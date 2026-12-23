const LibrarySync = (() => {
// One encrypted change list per browser. PATCH only our own file, so two
  // devices adding files concurrently do not replace each other's lists.
  const LOCK='tradelog-library-key-v1.json';
  const prefix='tradelog-library-v1-';
  const bookPrefix='tradelog-books-v1-';
  const chunk=512*1024;
  const enc=new TextEncoder(),dec=new TextDecoder();
  let store,busy=false,queued=false,timer,retry=0,controller,locked=false;
  const isID=id=>typeof id==='string'&&/^[a-f0-9]{5,64}$/i.test(id);
  const verify=(ok,message='云端资料不完整，已保留本机文件')=>{if(!ok)throw new Error(message)};
  function status(message,state=''){
    for(const el of document.querySelectorAll('[data-library-state]')){
      el.textContent=message;el.dataset.state=state;
    }
    for(const el of document.querySelectorAll('[data-library-now]')){
      el.textContent=getCloudConfig().token?'立即同步':'连接 GitHub';
      el.disabled=busy;
    }
    if(typeof Bookshelf!=='undefined')Bookshelf.syncStore?.updateLabels();
    const recovery=document.getElementById('libraryRecovery');
    if(recovery)recovery.hidden=!locked;
  }
  function device(namespace=prefix){
    const key='tradelog_library_device';
    let value=localStorage.getItem(key);
    if(!/^[0-9a-f-]{36}$/.test(value||'')){
      value=crypto.randomUUID();localStorage.setItem(key,value);
    }
    return namespace+value+'.json';
  }
  function assertCurrent(c){
    const cfg=getCloudConfig();
    verify(cfg.token===c.token&&cfg.gistId===c.gistId&&!c.signal.aborted,'已暂停资料同步');
  }
  async function request(c,id,files){
    assertCurrent(c);
    verify(!id||isID(id));
    const headers={Accept:'application/vnd.github+json',Authorization:`Bearer ${c.token}`};
    const opts={headers,signal:c.signal,cache:'no-store',redirect:'error'};
    if(files){
      headers['Content-Type']='application/json';
      opts.method=id?'PATCH':'POST';
      opts.body=JSON.stringify(id?{files}:{public:false,description:'TradeLog library · encrypted data',files});
    }
    const res=await fetch('https://api.github.com/gists'+(id?'/'+id:''),opts);
    verify(res.ok,`GitHub 请求失败 (${res.status})，本机资料已保留`);
    const result=await res.json();
    verify(result.public===false&&isID(result.id)&&(!id||result.id===id),'仅允许同步到非公开 Gist，请检查存档');
    verify(!result.truncated,'云端文件列表不完整，已暂停同步');
    c.renew();
    return result;
  }
  // Never forward a credential to a raw file URL.
  async function textFile(c,file){
    if(!file.truncated){verify(typeof file.content==='string');return file.content}
    const url=new URL(file.raw_url);
    verify(url.origin==='https://gist.githubusercontent.com');
    const res=await fetch(url,{signal:c.signal,credentials:'omit',cache:'no-store',redirect:'error'});
    verify(res.ok);return res.text();
  }
  function base64(bytes){
    let s='';
    for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(s);
  }
  const unpack=str=>Uint8Array.from(atob(str),ch=>ch.charCodeAt(0));
  const aes=raw=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
  async function derive(token,id,purpose){
    const source=await crypto.subtle.importKey('raw',enc.encode(token),'HKDF',false,['deriveBits']);
    const params={name:'HKDF',hash:'SHA-256',salt:enc.encode(id),info:enc.encode('tradelog-library/v1/'+purpose)};
    return new Uint8Array(await crypto.subtle.deriveBits(params,source,256));
  }
  async function seal(key,data,label){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(label)},key,data);
    return base64(iv)+'.'+base64(new Uint8Array(encrypted));
  }
  async function unseal(key,content,label){
    const [iv,data]=content.split('.');
    return crypto.subtle.decrypt({name:'AES-GCM',iv:unpack(iv),additionalData:enc.encode(label)},key,unpack(data));
  }
  // One shared library key, wrapped for the current token. The previous
  // token can be entered locally once when changing GitHub credentials.
  async function unlock(c,root,previous){
    const lock=root.files[LOCK];
    const current=await aes(await derive(c.token,c.gistId,'wrap'));
    let raw;
    if(lock){
      const entry=JSON.parse(await textFile(c,lock));
      try{
        raw=await unseal(current,entry.wrapped,LOCK);
        locked=false;
        return aes(raw);
      }catch{
        locked=true;
        verify(previous,'同步密钥有变化，请在云同步设置中用原密钥解锁资料');
        try{
          const old=await aes(await derive(previous,c.gistId,'wrap'));
          raw=await unseal(old,entry.wrapped,LOCK);
        }catch{throw new Error('原密钥不匹配，本机和云端资料均未更改')}
      }
    }else{
      verify(!Object.keys(root.files).some(k=>k.startsWith(prefix)||k.startsWith(bookPrefix)),'云端缺少资料密钥，已停止写入');
      raw=await derive(c.token,c.gistId,'content');
    }
    locked=false;
    c.newLock={content:JSON.stringify({v:1,wrapped:await seal(current,raw,LOCK)})};
    return aes(raw);
  }
  function order(a,b){
    if(!b)return 1;
    if(!a)return -1;
    return (a.changed||0)-(b.changed||0)||String(a.edit||'').localeCompare(b.edit||'');
  }
  function valid(item){
    verify(item&&['thoughts','backtests'].includes(item.area)&&typeof item.id==='string'&&/^(starter-[01]|[\da-f-]{36})$/.test(item.id));
    verify(typeof item.name==='string'&&typeof item.parent==='string'&&typeof item.folder==='boolean'&&Number.isFinite(item.time));
    if(!item.deleted&&!item.folder){
      verify(typeof item.kind==='string'&&Number.isSafeInteger(item.size)&&item.size>=0);
      verify(Array.isArray(item.parts)&&item.parts.length===Math.max(1,Math.ceil(item.size/chunk)));
      for(const [id,n] of item.parts)verify(isID(id)&&Number.isInteger(n)&&n>=0&&n<8);
    }
  }
  async function remoteRows(c,root,namespace=prefix,validate=valid){
    const merged=new Map();
    for(const [name,file] of Object.entries(root.files)){
      if(!name.startsWith(namespace))continue;
      const packed=JSON.parse(await textFile(c,file));
      const list=JSON.parse(dec.decode(await unseal(c.key,packed.data,name)));
      verify(Array.isArray(list));
      for(const row of list){
        validate(row);
        if(order(row,merged.get(row.id))>0)merged.set(row.id,row);
      }
    }
    return merged;
  }
  // Each content revision has its own chunks. Stay under the Gist inline
  // limit, and batch multiple small files in one request.
  async function pushFiles(c,rows){
    let batch=[],sent=0;
    const flush=async()=>{
      if(!batch.length)return;
      const files={};
      batch.forEach(({data},i)=>files['p'+i+'.txt']={content:data});
      const created=await request(c,'',files);
      batch.forEach(({row},i)=>row.parts.push([created.id,i]));
      batch=[];
    };
    for(const row of rows){
      if(row.folder||row.deleted||row.parts)continue;
      const {item,blob}=await store.readFile(row.id);
      if(!item||item.deleted||item.contentEdit!==row.contentEdit){
        queued=true;
        throw new Error('文件内容已变化，正在重新同步');
      }
      verify(blob&&blob.size===row.size,'本机文件缺失，未覆盖云端');
      row.parts=[];
      for(let i=0;i<Math.max(1,Math.ceil(blob.size/chunk));i++){
        const bytes=await blob.slice(i*chunk,(i+1)*chunk).arrayBuffer();
        const data=await seal(c.key,bytes,row.id+'/'+i);
        batch.push({row,data});
        sent+=bytes.byteLength;
        if(batch.length===8){
          status(`正在上传加密资料 · ${(sent/1048576).toFixed(1)} MB`,'syncing');
          await flush();
        }
      }
    }
    await flush();
  }
  async function download(c,row){
    const parts=[];
    for(const [id,index] of row.parts){
      if(c.last?.id!==id)c.last=await request(c,id);
      const file=c.last.files['p'+index+'.txt'];
      verify(file);
      parts.push(await unseal(c.key,await textFile(c,file),row.id+'/'+parts.length));
    }
    const blob=new Blob(parts,{type:row.mime||'application/octet-stream'});
    verify(blob.size===row.size);
    return blob;
  }
// A deletion is a versioned row. An offline device must not recreate it.
  // Recover children of a concurrently removed folder at the library root.
  function repair(rows){
    for(const item of rows.values()){
      if(item.deleted||!item.parent)continue;
      const seen=new Set([item.id]);
      let p=item;
      while(p.parent){
        p=rows.get(p.parent);
        if(!p?.folder||p.deleted||p.area!==item.area||seen.has(p.id)){
          item.parent='';
          item.changed=Math.max(Date.now(),(item.changed||0)+1);
          item.edit=crypto.randomUUID();
          break;
        }
        seen.add(p.id);
      }
    }
  }
  // Keep this manifest separate so an older client can still decode its
  // research files. No covers, file names or PDF bytes in the plain journal.
  function validateBook(row){
    verify(row&&typeof row.id==='string'&&/^local-[0-9a-z]{0,128}-\d+$/i.test(row.id));
    verify(Number.isSafeInteger(row.added)&&row.added>0&&Number.isSafeInteger(row.changed)&&typeof row.edit==='string');
    if(row.deleted)return;
    verify(typeof row.title==='string'&&Number.isSafeInteger(row.pages)&&row.pages>0);
    verify(Number.isSafeInteger(row.size)&&row.size>0&&row.id.endsWith('-'+row.size));
    verify(Array.isArray(row.parts)&&row.parts.length===Math.ceil(row.size/chunk));
    for(const [id,i] of row.parts)verify(isID(id)&&Number.isInteger(i)&&i>=0&&i<8);
  }
  function bookVersion(b){
    const version={id:b.id,added:b.added,changed:b.changed||b.added,edit:b.edit||''};
    return b.deleted?{...version,deleted:true}:{...version,title:b.title,pages:b.pages};
  }
  async function syncBooks(c,root){
    const shelf=typeof Bookshelf!=='undefined'&&Bookshelf.syncStore;
    verify(shelf,'书架未能加载，请刷新页面重试');
    const remote=await remoteRows(c,root,bookPrefix,validateBook);
    const local=new Map((await shelf.list()).map(book=>[book.id,book]));
    const listFile=device(bookPrefix);
    let refresh=false;
    try{
      for(const [id,book] of local){
        assertCurrent(c);
        const owner=book.syncedTo||book.pendingFor;
        if(owner&&owner!==c.gistId)continue;
        const there=remote.get(id);
        const row=bookVersion(book);
        if(order(row,there)<=0)continue;
        if(!row.deleted){
          const blob=await shelf.get(id);
          verify(blob&&id.endsWith('-'+blob.size),'本机 PDF 暂时无法读取，请重新打开书架');
          row.size=blob.size;
          if(there&&!there.deleted)row.parts=there.parts;
          else{
            // Checkpoint each completed encrypted batch in this browser.
            // Publish its location only after the entire PDF has arrived.
            row.parts=book.pendingFor===c.gistId&&book.pending?book.pending.slice():[];
            const count=Math.ceil(row.size/chunk);
            while(row.parts.length<count){
              assertCurrent(c);
              const from=row.parts.length,to=Math.min(count,from+8);
              status(`书架正在加密上传 · ${from} / ${count} 块`,'syncing');
              const files={};
              for(let part=from;part<to;part++){
                const bytes=await blob.slice(part*chunk,(part+1)*chunk).arrayBuffer();
                files['p'+(part-from)+'.txt']={content:await seal(c.key,bytes,id+'/'+part)};
              }
              const result=await request(c,'',files);
              for(let i=0;i<to-from;i++)row.parts.push([result.id,i]);
              assertCurrent(c);
              await shelf.apply(book,{...book,bytes:row.size,pendingFor:c.gistId,pending:row.parts.slice()});
              // Do not finish publishing a file removed while it was uploading.
              if(queued){
                const latest=(await shelf.list()).find(b=>b.id===id);
                if(!latest||order(bookVersion(latest),row)!==0)return null;
              }
            }
          }
        }
        validateBook(row);
        remote.set(id,row);
        const data=await seal(c.key,enc.encode(JSON.stringify([...remote.values()])),listFile);
        await request(c,c.gistId,{[listFile]:{content:JSON.stringify({v:1,data})}});
        assertCurrent(c);
        const confirmed={...book,syncedTo:c.gistId};
        delete confirmed.pending;delete confirmed.pendingFor;
        await shelf.apply(book,confirmed);
        refresh=true;
      }
      for(const [id,row] of remote){
        assertCurrent(c);
        const here=local.get(id);
        const owner=here?.syncedTo||here?.pendingFor;
        if(owner&&owner!==c.gistId)continue;
        const comparison=here?order(row,bookVersion(here)):1;
        if(comparison<0||(!comparison&&here?.syncedTo===c.gistId))continue;
        const next={...bookVersion(row),syncedTo:c.gistId};
        let file;
        if(!row.deleted){
          next.bytes=row.size;
          if(here&&!here.deleted&&here.cover)next.cover=here.cover;
          else{
            status('书架正在下载并校验 PDF…','syncing');
            file=await download(c,{...row,mime:'application/pdf'});
            next.cover=await shelf.cover(file,row.pages);
          }
        }
        assertCurrent(c);
        await shelf.apply(here,next,file);
        refresh=true;
      }
    }finally{
      if(refresh)await shelf.refresh();
    }
    return [...remote.values()].filter(row=>!row.deleted).length;
  }
  async function reconcile(c,previous){
    const root=await request(c,c.gistId);
    verify(root.files?.[CLOUD_GIST_FILENAME],'未找到原交易日志存档，已暂停资料同步');
    c.key=await unlock(c,root,previous);
    const remote=await remoteRows(c,root);
    const local=new Map((await store.transaction('readonly',nodes=>nodes.getAll())).map(row=>[row.id,row]));
    const merged=new Map(),downloads=new Map();
    for(const id of new Set([...remote.keys(),...local.keys()])){
      const here=local.get(id),there=remote.get(id);
      const row=order(here,there)>0?{...here}:{...there};
      // Legacy uploads have no contentEdit. A rename or move keeps the same bytes.
      if(!row.deleted&&!row.folder&&there?.parts&&row.contentEdit===there.contentEdit)row.parts=there.parts;
      else delete row.parts;
      if(!row.folder&&!row.deleted&&(!here||here.deleted||here.contentEdit!==row.contentEdit)){
        status(`正在下载加密资料 · 第 ${downloads.size+1} 个文件`,'syncing');
        downloads.set(id,await download(c,row));
      }
      merged.set(id,row);
    }
    repair(merged);
    const updates=Array.from(merged.values()).filter(row=>order(row,remote.get(row.id))>0);
    const files={};
    if(c.newLock)files[LOCK]=c.newLock;
    if(updates.length){
      await pushFiles(c,updates);
      const filename=device();
      const content=await seal(c.key,enc.encode(JSON.stringify([...merged.values()])),filename);
      files[filename]={content:JSON.stringify({v:1,data:content})};
    }
    if(Object.keys(files).length)await request(c,c.gistId,files);
    assertCurrent(c);
    const changes=[...merged.values()].filter(row=>order(row,local.get(row.id))>0);
    if(changes.length){
      await store.transaction('readwrite',(nodes,blobs)=>{
        for(const row of changes){
          const pending=nodes.get(row.id);
          pending.onsuccess=()=>{
            // Never overwrite an edit made while the network was in flight.
            const current=pending.result;
            if(current&&order(current,local.get(row.id))>0){queued=true;return}
            if(row.deleted)blobs.delete(row.id);
            else if(downloads.has(row.id))blobs.put(downloads.get(row.id),row.id);
            nodes.put(row);
          };
        }
      });
      await Promise.all(['backtests','thoughts'].map(store.refresh));
    }
    const fileCount=[...merged.values()].filter(x=>!x.folder&&!x.deleted).length;
    c.filesReady=true;
    const bookCount=await syncBooks(c,root);
    return {fileCount,bookCount};
  }
  function idle(){
    status('个人 PDF、回测和对话仅存本机，连接 GitHub 后自动加密同步。','off');
  }
  function schedule(delay=1100){
    if(!getCloudConfig().token){idle();return}
    clearTimeout(timer);
    if(busy){queued=true;return}
    status('书架、回测和对话待同步…','syncing');
    timer=setTimeout(()=>sync(),delay);
  }
  async function sync(previous=''){
    clearTimeout(timer);
    const cfg=getCloudConfig();
    if(!cfg.token){idle();return}
    if(!cfg.gistId){
      status('先连接交易日志的 GitHub 存档，再同步书架、回测和对话。','error');
      return;
    }
    if(busy){queued=true;return}
    busy=true;queued=false;
    controller=new AbortController();
    const c={...cfg,signal:controller.signal};
    // Limit inactivity per request, not total time for a large PDF.
    let timeout;
    c.renew=()=>{clearTimeout(timeout);timeout=setTimeout(()=>controller?.abort(),180000)};
    c.renew();
    status('正在同步书架、回测和对话…','syncing');
    let message,state;
    try{
      verify(!!crypto.subtle,'当前浏览器不支持加密，已暂停同步');
      const run=()=>reconcile(c,previous);
      const total=navigator.locks?await navigator.locks.request('tradelog-library',{signal:c.signal},run):await run();
      message='已加密同步 · 个人书架 '+(total.bookCount??0)+' 本 · 回测和对话 '+total.fileCount+' 份 · '+formatSyncClock(Date.now());
      state='ok';retry=0;
    }catch(err){
      state='error';
      const reason=err.name==='AbortError'?'连接超时':err.name==='OperationError'?'加密资料校验失败':err.message;
      message=(c.filesReady?'书架未同步，回测和对话已同步':'资料未同步')+` · ${reason||'请检查网络后重试'}`;
      if(!queued&&!locked&&getCloudConfig().token&&retry<3){
        timer=setTimeout(()=>sync(),[15000,60000,120000][retry++]);
      }
    }finally{
      clearTimeout(timeout);
      busy=false;controller=null;
      if(!getCloudConfig().token)idle();
      else if(queued)schedule(300);
      else status(message,state);
    }
  }
  function stop(){
    clearTimeout(timer);queued=false;locked=false;retry=0;controller?.abort();idle();
  }
  function init(api){
    store=api;
    const buttons=document.querySelectorAll('[data-library-now]');
    buttons.forEach(btn=>btn.onclick=()=>{
      const cfg=getCloudConfig();
      if(!cfg.token||locked)openCloudSyncModal();
      else if(!cfg.gistId)syncCloudAuto();
      else sync();
    });
    document.getElementById('libraryUnlock').onclick=()=>{
      const input=document.getElementById('libraryPrevious');
      const token=input.value.trim();input.value='';
      if(token)sync(token);
    };
    if(getCloudConfig().token)schedule(400);
    else idle();
    window.addEventListener('online',()=>schedule(200));
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden)schedule(300);
    });
  }
  return {init,schedule,stop,sync};
})();
