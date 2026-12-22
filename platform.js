'use strict';
(function(){
  const withTimeout = (ms, promise, tag) => Promise.race([
    promise,
    new Promise((_, rej) => setTimeout(() => rej(new Error('timeout:' + tag)), ms))
  ]);
  const delay = (ms, value) => new Promise(res => setTimeout(() => res(value), ms));
  const SAVE_KEY = 'tanks-vk-1';
  const SAVE_KEY_OK = 'tanks-ok-1';
  const SAVE_KEY_PIKABU = 'tanks-pikabu-1';

  /* Пикабу определяем ДО VK/OK: в iframe referrer могут скрыть, поэтому host,
     referrer и ?platform=pikabu проверяются все сразу. */
  function isPikabuHost(){
    try{
      const host = String(location.hostname || '').toLowerCase();
      if(/(^|\.)pikabu\.ru$/.test(host)) return true;
      const ref = String(document.referrer || '');
      if(/pikabu\.ru/i.test(ref)) return true;
      const p = new URLSearchParams(location.search);
      if(p.get('platform') === 'pikabu') return true;
    }catch(e){}
    return false;
  }

  let mode = isPikabuHost() ? 'pikabu' : ((typeof vkBridge !== 'undefined') ? 'vk' : 'local');
  let vkLang = null;
  let vkReady = false;
  let inited = false;

  function getCloudKey(){
    try {
      if(mode === 'ok') return SAVE_KEY_OK;
      if(mode === 'pikabu') return SAVE_KEY_PIKABU;
      return SAVE_KEY;
    } catch(e){ return SAVE_KEY; }
  }

  /* ===================== PIKABU =====================
     Один SDK на страницу. init() вне платформы может не завершиться вовсе,
     поэтому все вызовы идут через 15-секундный сторож, а игра стартует и без
     ответа: прогресс остаётся в localStorage, магазин/реклама тихо отключаются. */
  const PIKABU_SDK_URL = 'https://games.pikabu.ru/sdk/sdk.js';
  const PIKABU_INIT_TIMEOUT = 15000;
  const PIKABU_AD_FULLSCREEN_TIMEOUT = 45000;
  const PIKABU_AD_REWARDED_TIMEOUT = 130000;
  const PIKABU_PURCHASE_TIMEOUT = 240000;
  const PIKABU_AD_KINDS = ['preloader', 'fullscreen', 'rewarded'];

  let pkbSdk = null;
  let pkbInitPromise = null;
  let pkbWait = null;
  let pkbGaveUp = false;
  let pkbError = '';
  let pkbGameStartedSent = false;
  let pkbPlayer = { id:'', name:'', avatar:'', isAuthorized:false };

  function pkbWarn(msg, detail){
    try{ console.warn('[PKB] ' + msg, detail === undefined ? '' : detail); }catch(e){}
  }

  function pkbSyncPlayer(source){
    const data = source || (pkbSdk && pkbSdk.player) || null;
    if(!data) return pkbPlayer;
    pkbPlayer = {
      id: String(data.id == null ? '' : data.id),
      name: String(data.name == null ? '' : data.name),
      avatar: String(data.avatar == null ? '' : data.avatar),
      isAuthorized: !!data.isAuthorized
    };
    return pkbPlayer;
  }

  function pkbLoadScript(){
    return new Promise((resolve, reject) => {
      if(typeof window.PkbSDK !== 'undefined'){ resolve(); return; }
      const script = document.createElement('script');
      script.src = PIKABU_SDK_URL;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('pkb_sdk_load_failed'));
      (document.head || document.body).appendChild(script);
    });
  }

  function pkbSubscribe(){
    if(!pkbSdk || typeof pkbSdk.on !== 'function') return;
    try{
      pkbSdk.on('userAuthorized', authorized => { pkbSyncPlayer(authorized || null); });
      pkbSdk.on('storageSaveError', reason => { pkbWarn('storage save error', reason); });
    }catch(e){ pkbWarn('subscribe failed', e); }
  }

  function pkbBegin(){
    if(pkbInitPromise) return pkbInitPromise;
    pkbInitPromise = pkbLoadScript()
      .then(() => {
        if(!window.PkbSDK || typeof window.PkbSDK.init !== 'function') throw new Error('pkb_sdk_missing');
        return window.PkbSDK.init();
      })
      .then(instance => {
        pkbSdk = instance || window.PkbSDK || null;
        pkbError = pkbSdk ? '' : 'pkb_sdk_missing';
        pkbSyncPlayer();
        pkbSubscribe();
        return pkbSdk;
      })
      .catch(error => {
        pkbError = error && error.message ? String(error.message) : String(error);
        pkbWarn('SDK init failed', pkbError);
        return null;
      });
    return pkbInitPromise;
  }

  /* Резолвится всегда: SDK, если успел, иначе null по сторожу. Повторно не
     ждём 15 с — после первой неудачи отдаём null сразу; поздний handshake
     всё равно подхватится, потому что первым делом проверяем pkbSdk. */
  function pkbStart(){
    if(pkbSdk) return Promise.resolve(pkbSdk);
    if(pkbGaveUp) return Promise.resolve(null);
    if(pkbWait) return pkbWait;
    const wait = Promise.race([pkbBegin(), delay(PIKABU_INIT_TIMEOUT, null)]).then(value => {
      if(!value && !pkbSdk){
        pkbGaveUp = true;
        if(!pkbError) pkbError = 'sdk_timeout';
        if(pkbWait === wait) pkbWait = null;
      }
      return value;
    });
    pkbWait = wait;
    return wait;
  }

  function pkbStorageSet(key, obj){
    if(!pkbSdk || !pkbSdk.storage || typeof pkbSdk.storage.set !== 'function') return Promise.resolve(false);
    try{
      return Promise.resolve(pkbSdk.storage.set(String(key), obj)).then(() => true, err => {
        pkbWarn('storage set failed', err);
        return false;
      });
    }catch(e){ pkbWarn('storage set failed', e); return Promise.resolve(false); }
  }

  function pkbStorageGet(key){
    if(!pkbSdk || !pkbSdk.storage || typeof pkbSdk.storage.get !== 'function') return Promise.resolve(null);
    try{
      return Promise.resolve(pkbSdk.storage.get(String(key))).catch(err => {
        pkbWarn('storage get failed', err);
        return null;
      });
    }catch(e){ pkbWarn('storage get failed', e); return Promise.resolve(null); }
  }

  /* Игра пришла из VK/OK и зовёт межстраничную рекламу 'interstitial';
     в SDK Пикабу тот же формат называется 'fullscreen'. */
  function pkbAdKind(kind){
    return kind === 'interstitial' ? 'fullscreen' : kind;
  }

  function pkbCanShow(kind){
    if(mode !== 'pikabu') return Promise.resolve(false);
    kind = pkbAdKind(kind);
    if(PIKABU_AD_KINDS.indexOf(kind) < 0) return Promise.resolve(false);
    return pkbStart().then(sdk => {
      if(!sdk || !sdk.ads || !sdk.ads[kind] || typeof sdk.ads[kind].show !== 'function') return false;
      const ads = sdk.ads[kind];
      if(typeof ads.canShow !== 'function') return true;
      return Promise.resolve(ads.canShow()).then(allowed => !!allowed, () => false);
    }).catch(() => false);
  }

  function adFail(reason){ return { shown:false, reward:false, reason:String(reason || '') }; }

  function pkbShowAd(kind){
    if(mode !== 'pikabu') return Promise.resolve(adFail('not_pikabu'));
    kind = pkbAdKind(kind);
    if(PIKABU_AD_KINDS.indexOf(kind) < 0) return Promise.resolve(adFail('unsupported_kind'));
    return pkbStart().then(sdk => {
      if(!sdk) return adFail('sdk_unavailable');
      const ads = sdk.ads && sdk.ads[kind];
      if(!ads || typeof ads.show !== 'function') return adFail('not_supported');
      return Promise.resolve(typeof ads.canShow === 'function' ? ads.canShow() : true).then(allowed => {
        if(!allowed) return adFail('no_fill');
        const budget = kind === 'rewarded' ? PIKABU_AD_REWARDED_TIMEOUT : PIKABU_AD_FULLSCREEN_TIMEOUT;
        return withTimeout(budget, Promise.resolve(ads.show()), kind + '_ad').then(result => {
          if(kind === 'rewarded'){
            /* SDK: { rendered, reward, reason? }. reward===true — ролик досмотрен до конца.
               reward:false при rendered:true — игрок закрыл окно раньше таймера (или стоит
               блокировщик рекламы); rendered:false — показа не было, причина в reason. */
            if(result && result.reward === true) return { shown:true, reward:true, rendered:true, reason:'' };
            const rendered = !!(result && result.rendered === true);
            let reason;
            if(rendered) reason = 'not_watched';
            else if(result && result.reason) reason = 'not_rendered:' + String(result.reason);
            else reason = 'empty_result';
            return { shown:false, reward:false, rendered:rendered, reason:reason };
          }
          const shown = !!(result && (result.rendered === true || result.shown === true));
          return { shown:shown, reward:false, reason: shown ? '' : ((result && result.reason) || 'no_fill') };
        }, error => {
          const msg = error && error.message ? String(error.message) : String(error);
          pkbWarn(kind + ' ad failed', msg);
          return adFail(/^timeout/.test(msg) ? 'timeout' : 'error');
        });
      }, error => {
        pkbWarn(kind + ' canShow failed', error);
        return adFail('no_fill');
      });
    }).catch(error => {
      pkbWarn(kind + ' ad failed', error);
      return adFail('error');
    });
  }

  function pikabuNormaliseProducts(source){
    const list = [];
    if(!source) return list;
    for(let i = 0; i < source.length; i++){
      const p = source[i];
      if(!p || typeof p !== 'object') continue;
      list.push({
        id: String(p.id == null ? '' : p.id),
        name: String(p.name == null ? '' : p.name),
        price: Number(p.price) || 0,
        currencyCode: String(p.currencyCode || 'RUB'),
        formattedPrice: String(p.formattedPrice || ''),
        type: String(p.type || '')
      });
    }
    return list;
  }

  function pikabuGetProducts(){
    if(mode !== 'pikabu') return Promise.resolve([]);
    return pkbStart().then(sdk => {
      if(!sdk || !sdk.store || typeof sdk.store.getProducts !== 'function') return [];
      return Promise.resolve(sdk.store.getProducts()).then(list => {
        const arr = Array.isArray(list) ? list : (list && Array.isArray(list.products) ? list.products : []);
        return pikabuNormaliseProducts(arr);
      }, error => { pkbWarn('products rejected', error); return []; });
    }).catch(error => { pkbWarn('products failed', error); return []; });
  }

  /* Покупка: клиент получает signedData (JWT), начисляет товар только после
     проверки на сервере. Секрет SDK в браузере не используется. */
  function pikabuPurchase(productId, developerPayload){
    if(mode !== 'pikabu') return Promise.resolve({ success:false, error:'not_pikabu' });
    const id = String(productId == null ? '' : productId);
    if(!id) return Promise.resolve({ success:false, error:'missing_product_id' });
    return pkbStart().then(sdk => {
      if(!sdk || !sdk.store || typeof sdk.store.purchase !== 'function')
        return { success:false, error:'sdk_unavailable' };
      const options = { productId:id };
      if(developerPayload != null && developerPayload !== '') options.developerPayload = String(developerPayload);
      return withTimeout(PIKABU_PURCHASE_TIMEOUT, Promise.resolve(sdk.store.purchase(options)), 'purchase')
        .then(result => {
          if(!result || !result.success || !result.purchase)
            return { success:false, error:String((result && (result.reason || result.error)) || 'unknown') };
          const purchase = result.purchase;
          const purchaseId = String(purchase.purchaseId || '');
          const isConsumable = !!purchase.isConsumable;
          const signed = typeof purchase.getSignedData === 'function'
            ? purchase.getSignedData()
            : Promise.resolve('');
          return Promise.resolve(signed).catch(() => '').then(signedData => ({
            success:true,
            error:null,
            purchaseId:purchaseId,
            signedData:String(signedData || ''),
            isConsumable:isConsumable
          }));
        }, error => {
          const msg = error && error.message ? String(error.message) : String(error);
          pkbWarn('purchase failed', msg);
          return { success:false, error:/^timeout/.test(msg) ? 'timeout' : 'purchase_failed' };
        });
    }).catch(error => {
      pkbWarn('purchase failed', error);
      return { success:false, error:'sdk_unavailable' };
    });
  }

  function pikabuConsume(purchaseId){
    if(mode !== 'pikabu') return Promise.resolve(false);
    const id = String(purchaseId == null ? '' : purchaseId);
    if(!id) return Promise.resolve(false);
    return pkbStart().then(sdk => {
      if(!sdk || !sdk.store || typeof sdk.store.consumePurchase !== 'function') return false;
      return Promise.resolve(sdk.store.consumePurchase(id)).then(result => {
        return !!(result && (result.success === undefined ? true : result.success));
      }, error => { pkbWarn('consume rejected', error); return false; });
    }).catch(error => { pkbWarn('consume failed', error); return false; });
  }

  function pikabuGetPurchases(){
    if(mode !== 'pikabu') return Promise.resolve([]);
    return pkbStart().then(sdk => {
      if(!sdk || !sdk.store || typeof sdk.store.getPurchases !== 'function') return [];
      return Promise.resolve(sdk.store.getPurchases()).then(list => {
        const arr = Array.isArray(list) ? list : [];
        return Promise.all(arr.map(p => {
          const signed = typeof p.getSignedData === 'function' ? p.getSignedData() : Promise.resolve('');
          return Promise.resolve(signed).catch(() => '').then(signedData => ({
            purchaseId:String(p.purchaseId || ''),
            productId:String(p.productId || ''),
            isConsumable:!!p.isConsumable,
            developerPayload:String(p.developerPayload || ''),
            signedData:String(signedData || '')
          }));
        }));
      }, error => { pkbWarn('purchases rejected', error); return []; });
    }).catch(error => { pkbWarn('purchases failed', error); return []; });
  }

  /* ===================== VK / OK ===================== */
  async function detectPlatform(){
    try{
      const p = new URLSearchParams(location.search);
      if(p.get('vk_client') === 'ok') return 'ok';
      if(/_ok$/i.test(p.get('vk_platform') || '')) return 'ok';
    }catch(e){}
    if(typeof vkBridge === 'undefined') return 'local';
    try{
      const lp = await vkBridge.send('VKWebAppGetLaunchParams');
      const p = (lp && lp.vk_platform) || '';
      if(p.includes('ok')) return 'ok';
      return 'vk';
    }catch(e){ return 'vk'; }
  }

  async function init(){
    if(mode === 'pikabu'){
      /* VK-SDK на Пикабу не трогаем вообще: только Pikabu SDK и его сторож. */
      await pkbStart();
    } else if(mode === 'vk'){
      const timeout = (ms, promise) => Promise.race([
        promise,
        new Promise((_, rej) => setTimeout(() => rej(new Error('vk timeout')), ms))
      ]);
      try{
        await timeout(1500, vkBridge.send('VKWebAppInit'));
        vkReady = true;
        mode = await detectPlatform();
      }catch(e){ console.warn('[Platform] init timeout/fail:', e); mode = 'local'; }
      if(mode === 'vk' || mode === 'ok'){
        try{
          const lp = await timeout(1500, vkBridge.send('VKWebAppGetLaunchParams'));
          if(lp && lp.vk_language) vkLang = lp.vk_language;
        }catch(e){}
      }
    }
    if(window.Platform) window.Platform.mode = mode;
    inited = true;
    return true;
  }

  function adsAvailable(){ return (mode === 'vk' || mode === 'ok') && inited && vkReady; }

  async function showRewarded(cb){
    if((mode !== 'vk' && mode !== 'ok') || !inited){ cb && cb(false); return; }
    try{
      const res = await vkBridge.send('VKWebAppShowNativeAds', { ad_format: 'reward' });
      cb && cb(!!(res && res.result));
    }catch(e){
      const code = (e && e.error_data && e.error_data.error_code) || (e && e.code);
      if(code === 3003) console.warn('[Platform] Ads 3003 — блок не активирован (нужна публикация)');
      else console.warn('[Platform] rewarded error:', e);
      cb && cb(false);
    }
  }

  async function showInterstitial(cb){
    if((mode !== 'vk' && mode !== 'ok') || !inited){ cb && cb(); return; }
    try{
      await vkBridge.send('VKWebAppShowNativeAds', { ad_format: 'interstitial' });
    }catch(e){
      const code = (e && e.error_data && e.error_data.error_code) || (e && e.code);
      if(code === 3003) console.warn('[Platform] Ads 3003 — блок не активирован');
      else console.warn('[Platform] interstitial error:', e);
    }
    cb && cb();
  }

  function showOrderBox(itemData, cb){
    cb = cb || function(){};
    if(!(window.vkBridge && ((typeof isVK === 'function' && isVK()) || (typeof isOK === 'function' && isOK())))){
      cb(false, {error:'not_platform'}); return;
    }
    const itemId = (typeof itemData === 'string')
      ? itemData
      : (itemData && itemData.id);
    if(!itemId){ cb(false, {error:'missing_item_id'}); return; }
    vkBridge.send('VKWebAppShowOrderBox', { type: 'item', item: itemId })
      .then(res => {
        const success = !!(res && (res.success === true || res.result === true || res.result === 'ok'));
        cb(success, res);
      })
      .catch(err => cb(false, err));
  }

  async function save(dataObj, onResult){
    const json = JSON.stringify(dataObj);
    if(json.length > 4000 && mode !== 'pikabu') console.warn('[Platform] Save size', json.length, 'bytes (>4000)');
    if(mode === 'pikabu'){
      /* localStorage — офлайн-копия и страховка на случай, если SDK молчит. */
      let localOk = false;
      try{ localStorage.setItem(SAVE_KEY_PIKABU, json); localOk = true; }catch(e){}
      const sdk = await pkbStart();
      if(!sdk){ if(onResult) onResult(localOk); return; }
      const ok = await pkbStorageSet(SAVE_KEY_PIKABU, dataObj);
      if(onResult) onResult(ok || localOk);
      return;
    }
    if(mode === 'vk' || mode === 'ok'){
      let ok = false;
      for(let attempt = 1; attempt <= 3 && !ok; attempt++){
        try{
          await withTimeout(3000,
            vkBridge.send('VKWebAppStorageSet', { key: getCloudKey(), value: json }),
            'save#' + attempt);
          ok = true;
        }catch(e){
          console.warn('[Platform] save attempt', attempt, 'failed:', e);
        }
      }
      if(onResult) onResult(ok);
    } else {
      try{ localStorage.setItem(SAVE_KEY, json); if(onResult) onResult(true); }
      catch(e){ if(onResult) onResult(false); }
    }
  }

  async function load(){
    if(mode === 'pikabu'){
      const sdk = await pkbStart();
      if(sdk){
        const value = await pkbStorageGet(SAVE_KEY_PIKABU);
        if(value != null && value !== ''){
          try{
            const obj = typeof value === 'string' ? JSON.parse(value) : value;
            if(obj && typeof obj === 'object'){
              try{ localStorage.setItem(SAVE_KEY_PIKABU, JSON.stringify(obj)); }catch(e){}
              return obj;
            }
          }catch(e){ pkbWarn('cloud save parse failed', e); }
        }
      }
      try{ const s = localStorage.getItem(SAVE_KEY_PIKABU); return s ? JSON.parse(s) : null; }
      catch(e){ return null; }
    }
    if(mode === 'vk' || mode === 'ok'){
      try{
        const res = await withTimeout(1500,
          vkBridge.send('VKWebAppStorageGet', { keys: [getCloudKey()] }),
          'load');
        const v = res && res.keys && res.keys[0] && res.keys[0].value;
        return v ? JSON.parse(v) : null;
      }catch(e){ console.warn('[Platform] load failed:', e); return null; }
    } else {
      try{ const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; }
      catch(e){ return null; }
    }
  }

  function getLang(){
    if((mode === 'vk' || mode === 'ok') && vkLang) return vkLang;
    return navigator.language || 'ru';
  }

  function isVK(){ return mode === 'vk'; }
  function isOK(){ return mode === 'ok'; }
  function isPikabu(){ return mode === 'pikabu'; }

  function getPlayer(){
    if(mode === 'pikabu' && pkbSdk && pkbSdk.player && pkbSdk.player.id != null)
      pkbSyncPlayer(pkbSdk.player);
    return { id:pkbPlayer.id, name:pkbPlayer.name, avatar:pkbPlayer.avatar, isAuthorized:pkbPlayer.isAuthorized };
  }

  function pikabuReady(){ return !!pkbSdk; }
  function pikabuError(){ return String(pkbError || ''); }

  /* Один раз после первого готового экрана: до этого платформа вправе держать
     свой прелоадер. Повторный вызов ничего не делает. */
  function gameStarted(){
    if(mode !== 'pikabu') return false;
    if(pkbGameStartedSent) return true;
    pkbGameStartedSent = true;
    pkbStart().then(sdk => {
      if(!sdk || typeof sdk.gameStarted !== 'function') return;
      try{ sdk.gameStarted(); }catch(e){ pkbWarn('gameStarted failed', e); }
    });
    return true;
  }

  function vibrate(ms){
    if(mode !== 'pikabu') return false;
    const duration = Math.max(0, Math.min(1000, parseInt(ms, 10) || 30));
    if(pkbSdk && typeof pkbSdk.vibrate === 'function'){
      try{ pkbSdk.vibrate(duration); return true; }catch(e){}
    }
    try{ if(navigator && typeof navigator.vibrate === 'function') return navigator.vibrate(duration); }catch(e){}
    return false;
  }

  /* Пауза/возобновление: базовый visibilitychange работает всегда; на Пикабу
     дополнительно подписываемся на события SDK, если он их отдаёт. */
  function pkbSubscribeEvent(names, cb){
    if(!pkbSdk || typeof pkbSdk.on !== 'function') return;
    names.forEach(name => {
      try{ pkbSdk.on(name, () => { cb && cb(); }); }catch(e){}
    });
  }

  function onPause(cb){
    document.addEventListener('visibilitychange', ()=>{ if(document.hidden) cb && cb(); });
    if(mode === 'vk' || mode === 'ok'){ try{ vkBridge.subscribe(ev => { if(ev.detail.type === 'VKWebAppViewHide') cb && cb(); }); }catch(e){} }
    else if(mode === 'pikabu'){
      const listen = () => pkbSubscribeEvent(['viewHide', 'appPause', 'pause'], cb);
      if(pkbSdk) listen(); else pkbStart().then(listen);
    }
  }
  function onResume(cb){
    document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) cb && cb(); });
    if(mode === 'vk' || mode === 'ok'){ try{ vkBridge.subscribe(ev => { if(ev.detail.type === 'VKWebAppViewRestore') cb && cb(); }); }catch(e){} }
    else if(mode === 'pikabu'){
      const listen = () => pkbSubscribeEvent(['viewRestore', 'appResume', 'resume'], cb);
      if(pkbSdk) listen(); else pkbStart().then(listen);
    }
  }

  function gameplayStart(){ if(mode === 'android'){ /* stub для ЭТАПА 6 */ } }
  function gameplayStop(){ if(mode === 'android'){ /* stub для ЭТАПА 6 */ } }
  function rateGame(){ if(mode === 'android'){ console.log('[Android] rateGame stub'); } }

  window.Platform = {
    mode, init, adsAvailable, showRewarded, showInterstitial,
    save, load, getLang, isVK, isOK, isPikabu, onPause, onResume,
    gameplayStart, gameplayStop, rateGame, SAVE_KEY,
    /* Пикабу: игрок, облако, реклама, магазин, gameStarted, вибрация. */
    SAVE_KEY_PIKABU, getPlayer, pikabuReady, pikabuError,
    pikabuCanShow: pkbCanShow, pikabuShowAd: pkbShowAd,
    purchase: pikabuPurchase, consume: pikabuConsume,
    getPurchases: pikabuGetPurchases, getProducts: pikabuGetProducts,
    gameStarted, vibrate,
    showBanner: async () => {
      // Временно отключено до прохождения модерации
      return;

      /* Закомментированный код на будущее:
      if (mode !== 'vk' || !vkReady) return;
      try {
        await vkBridge.send('VKWebAppShowBannerAd', {
          banner_location: 'bottom',
          layout_type: 'resize',
          height_type: 'small'
        });
        console.log('[Platform] Banner shown');
      } catch (e) {
        console.warn('[Platform] Banner failed:', e);
      }
      */
    }
  };
  window.Platform.showOrderBox = showOrderBox;
})();
