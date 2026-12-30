const Bookshelf = (() => {
const books=[
    ['futures','期货与日内交易研究手册','从订单流、期限结构到组合风险',300,3301150],
    ['playbook','手工交易策略回放手册','站内选编 · 12 套手工交易练习',13,539034],
    ['factors','交易因子速查手册','站内选编 · 34 个因子的算法与验证',35,955300]
  ].map(([id,title,label,pages,bytes])=>({id,title,label,pages,bytes,url:`./assets/books/${id}.pdf`,cover:`./assets/books/${id}.png`}));
  const $=id=>document.getElementById(id);
  const esc=v=>escapeHtml(String(v));
  const small=()=>matchMedia('(max-width:840px)').matches;
  const limit=(n,min,max)=>Math.min(max,Math.max(min,n));
  const key=id=>'tradelog_reader_v1_'+id;
  const memory=new Map();
  let active,dbPromise,lib;
  const icon=name=>`<i class="fa-solid fa-${name}" aria-hidden="true"></i>`;
  function read(id){
    if(memory.has(id))return memory.get(id);
    try{
      const d=JSON.parse(localStorage.getItem(key(id)));
      if(d&&Number.isInteger(d.page)&&Array.isArray(d.marks))return d;
    }catch{}
    return {page:1,offset:0,left:0,marks:[],zoom:1};
  }
  function save(r){
    if(!r?.ready||r!==active)return;
    const d={...r.pos,zoom:r.zoom,marks:r.marks,started:true,lastOpened:Date.now()};
    memory.set(r.book.id,d);
    try{localStorage.setItem(key(r.book.id),JSON.stringify(d))}
    catch{$('bkWarn').textContent='存储空间不足，进度只在本页保留。'}
  }
  function saveSoon(r){
    clearTimeout(r.timer);
    r.timer=setTimeout(()=>save(r),250);
  }
  // The existing book store is also the offline queue. Never put a PDF in
  // the trading journal or the public website.
  const scheduleBooks=()=>{if(typeof LibrarySync!=='undefined')LibrarySync.schedule()};
  const changed=book=>book?.changed||book?.added||0;
  const sameVersion=(a,b)=>changed(a)===changed(b)&&a?.edit===b?.edit;
  function label(book){
    if(!book.added)return book.label;
    const cfg=getCloudConfig();
    if(!cfg.token)return book.syncedTo?'本机可读 · 已断开同步':'本机可读 · 等待连接云端';
    if(book.syncedTo&&cfg.gistId&&book.syncedTo!==cfg.gistId)return '属于其他云存档 · 未上传';
    if(book.syncedTo&&book.syncedTo===cfg.gistId)return '个人 PDF · 已加密同步';
    if(book.pending?.length&&book.pendingFor===cfg.gistId){
      const percent=Math.min(99,Math.floor(book.pending.length*524288/book.bytes*100));
      return '个人 PDF · 已上传 '+percent+'%';
    }
    return '个人 PDF · 待上传';
  }
  function updateLabels(){
    if(!$('bkGrid'))return;
    if(getCloudConfig().token&&$('bkMsg').textContent.endsWith('连接 GitHub 后将自动上传。'))$('bkMsg').textContent='';
    for(const node of $('bkGrid').querySelectorAll('[data-book]')){
      const b=books.find(x=>x.id===node.dataset.book);
      if(b?.added)node.querySelector('.bk-desc p').textContent=label(b);
    }
  }
  async function storage(action,id,data,file){
    if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open('tradelog_personal_books',1);
      req.onupgradeneeded=()=>{
        req.result.createObjectStore('catalog',{keyPath:'id'});
        req.result.createObjectStore('files');
      };
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    const db=await dbPromise;
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['catalog','files'],['list','get'].includes(action)?'readonly':'readwrite');
      const catalog=tx.objectStore('catalog'),files=tx.objectStore('files');
      let req;
      if(action==='list')req=catalog.getAll();
      if(action==='get')req=files.get(id);
      if(action==='put'){catalog.put(data);files.put(file,id)}
      if(action==='remove'){
        // Keep a versioned deletion so offline devices do not put the book back.
        catalog.put(data);files.delete(id);
      }
      if(action==='apply'){
        req=catalog.get(id);
        req.onsuccess=()=>{
          const row=req.result;
          if(!sameVersion(row,data.before)){scheduleBooks();return}
          if(data.deleted)files.delete(id);
          else if(file)files.put(file,id);
          catalog.put(data.next);
        };
      }
      tx.oncomplete=()=>resolve(req?.result);
      tx.onerror=tx.onabort=()=>reject(tx.error);
    });
  }
// The reader and PDF download start in parallel. Only warm books on the shelf.
  const prepared=new Map(), downloads=new Map();
  const cacheName='tradelog-shelf-v1';
  const version='366077f';
  const resource=b=>new URL(b.url+'?edition='+version,document.baseURI).href;
  const canWarm=()=>!navigator.connection?.saveData&&!/^(slow-)?2g$/.test(navigator.connection?.effectiveType);
  let pdfWorker,engineLoading;
  async function engine(){
    if(!lib){
      const pdfModUrl=new URL('./assets/pdfjs/pdf.min.js',document.baseURI).href;
      engineLoading??=import(pdfModUrl).catch(err=>{engineLoading=null;throw err});
      lib=await engineLoading;
      lib.GlobalWorkerOptions.workerSrc=new URL('./assets/pdfjs/pdf.worker.min.js',document.baseURI).href;
    }
    if(!pdfWorker||pdfWorker.destroyed)pdfWorker=new lib.PDFWorker();
  }
  // On slow connections a multi-megabyte PDF can occupy the entire pipe.
  // Give the visible page, its neighbour and any immediate jumps a head start.
  async function waitForReadingPage(book){
    const end=performance.now()+8000;
    while(active?.book.id===book.id&&performance.now()<end){
      const r=active;
      const image=r.nodes[r.pos.page-1]?.querySelector('.bk-quick-page');
      const next=r.nodes[r.pos.page]?.querySelector('.bk-quick-page');
      if(image?.complete&&(!next||next.complete)&&performance.now()-r.lastMove>1250)return;
      await new Promise(resolve=>setTimeout(resolve,100));
    }
  }
  async function cachedPDF(book){
    const url=resource(book);
    let cache,response;
    try{
      cache=await caches.open(cacheName);
      response=await cache.match(url);
    }catch{}
    if(!response){
      await waitForReadingPage(book);
      response=await fetch(url,{cache:'force-cache',priority:'low'});
      if(!response.ok)throw new Error('书籍下载失败');
    }
    const bytes=await response.arrayBuffer();
    if(bytes.byteLength!==book.bytes||new DataView(bytes).getUint32(0)!==0x25504446){
      cache?.delete(url).catch(()=>{});
      throw new Error('书籍下载不完整');
    }
    if(cache&&!response.headers.has('x-book-copy')){
      cache.put(url,new Response(bytes.slice(0),{headers:{'Content-Type':'application/pdf','X-Book-Copy':'1'}})).catch(()=>{});
    }
    return bytes;
  }
  function download(book){
    if(!downloads.has(book.id)){
      const fetchBook=cachedPDF(book).finally(()=>downloads.delete(book.id));
      downloads.set(book.id,fetchBook);
    }
    return downloads.get(book.id);
  }
  function expire(entry,ms=120000){
    clearTimeout(entry.timer);
    entry.timer=setTimeout(()=>{
      if(active?.book.id===entry.book.id)return;
      if(prepared.get(entry.book.id)===entry)prepared.delete(entry.book.id);
      entry.task?.destroy().catch(()=>{});
    },ms);
  }
  function prepare(book){
    let entry=prepared.get(book.id);
    if(!entry){
      entry={book};
      prepared.set(book.id,entry);
      entry.ready=Promise.all([engine(),download(book)]).then(async ([,bytes])=>{
        entry.task=load({data:new Uint8Array(bytes)});
        const doc=await entry.task.promise;
        await doc.getPage(limit(read(book.id).page,1,doc.numPages));
        return doc;
      }).catch(err=>{
        if(prepared.get(book.id)===entry)prepared.delete(book.id);
        entry.task?.destroy().catch(()=>{});
        throw err;
      });
    }
    expire(entry);
    return entry.ready;
  }
  function warm(){
    if(!canWarm()||document.hidden)return;
    const last=books.filter(b=>b.url).sort((a,b)=>(read(b.id).lastOpened||0)-(read(a.id).lastOpened||0))[0];
    prefetchPage(last);
    if(window.caches)caches.open(cacheName).then(cache=>cache.match(resource(last))).then(hit=>{
      if(hit)prepare(last).catch(()=>{});
    }).catch(()=>{});
  }
  const warmedPages=new Map();
  function prefetchPage(book){
    const page=Math.max(2,read(book.id).page);
    if(warmedPages.get(book.id)?.page===page)return;
    const image=new Image();
    image.fetchPriority='high';
    image.src=pageSource(book,page);
    warmedPages.set(book.id,{page,image});
  }
// The published editions have lightweight page renders and a link map.
  // They can be read, bookmarked and navigated before PDF.js is available.
  function pageSource(book,page){
    return page===1?book.cover:`./assets/books/${book.id}/${page}.webp`;
  }
  function pageImage(r,job,node,n){
    const img=document.createElement('img');
    job.image=img;
    img.className='bk-quick-page';
    img.alt=`${r.book.title} · 第 ${n} 页`;
    img.fetchPriority=r.pos.page===n?'high':'low';
    img.decoding='async';
    img.onerror=()=>{img.remove()};
    img.src=pageSource(r.book,n);
    node.append(img);
  }
  function pageLinks(r,node,n){
    for(const [to,x,y,width,height] of r.edition.links[n-1]){
      const link=document.createElement('a');
      if(Number.isInteger(to)){
        link.title=`前往第 ${to} 页`;
        link.href='#bookshelf';
        link.onclick=e=>{e.preventDefault();jump(r,to)};
      }else if(/^https?:\/\//i.test(to)){
        link.title=to;link.href=to;link.target='_blank';link.rel='noopener noreferrer';
      }else continue;
      link.className='bk-link';
      link.setAttribute('aria-label',link.title);
      Object.assign(link.style,{left:x/100+'%',top:y/100+'%',width:width/100+'%',height:height/100+'%'});
      node.append(link);
    }
  }
  function enhance(r){
    const load=prepare(r.book).then(doc=>{
      if(active===r)r.doc=doc;
      return doc;
    }).catch(()=>{
      if(active===r){
        $('bkWarn').innerHTML='当前可按页阅读。<button>重试加载高清正文</button>';
        $('bkWarn').querySelector('button').onclick=()=>{
          $('bkWarn').textContent='';
          enhance(r);
          for(const node of r.rendered.keys())dispose(r,node);
          paintVisible(r);
        };
      }
      return null;
    });
    r.full=load;
  }
  function load(source){
    const root=new URL('./assets/pdfjs/',document.baseURI).href;
    return lib.getDocument({...source,worker:pdfWorker,cMapUrl:root+'cmaps/',cMapPacked:true,
      standardFontDataUrl:root+'standard_fonts/',wasmUrl:root+'wasm/',isEvalSupported:false,enableXfa:false});
  }
  async function makeCover(doc){
      const first=await doc.getPage(1),base=first.getViewport({scale:1});
      const viewport=first.getViewport({scale:640/Math.max(base.width,base.height)});
      const canvas=document.createElement('canvas');
      canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      await first.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
      return canvas.toDataURL('image/jpeg',.88);
  }
  async function restoreCover(blob,pages){
    await engine();
    const task=load({data:new Uint8Array(await blob.arrayBuffer())});
    try{
      const doc=await task.promise;
      if(doc.numPages!==pages)throw new Error('PDF 页数不符，未替换本机书籍');
      return await makeCover(doc);
    }finally{await task.destroy().catch(()=>{})}
  }
  async function reloadShelf(){
    const local=(await storage('list')).filter(item=>!item.deleted).sort((a,b)=>a.added-b.added);
    books.splice(books.filter(book=>book.url).length,books.length,...local);
    shelf();
  }
  async function applyBook(before,next,file){
    await storage('apply',next.id,{before,next,deleted:!!next.deleted},file);
    if(next.pending){
      const book=books.find(b=>b.id===next.id);
      if(book&&sameVersion(book,before)){Object.assign(book,next);updateLabels()}
    }
  }
  const syncStore={
    list:()=>storage('list'),get:id=>storage('get',id),
    apply:applyBook,refresh:reloadShelf,cover:restoreCover,updateLabels
  };
  async function add(file){
    const msg=$('bkMsg');
    let task;
    $('bkUpload').disabled=true;
    msg.textContent='正在读取本地 PDF…';
    try{
      await engine();
      task=load({data:new Uint8Array(await file.arrayBuffer())});
      const doc=await task.promise;
      const id='local-'+doc.fingerprints[0].replace(/[^a-z0-9]/gi,'')+'-'+file.size;
      if(books.some(b=>b.id===id)){msg.textContent='这本书已经在书架上。';return}
      const book={id,title:file.name.replace(/\.pdf$/i,''),pages:doc.numPages,cover:await makeCover(doc),added:Date.now(),bytes:file.size,edit:crypto.randomUUID()};
      await storage('put',id,book,file);
      await reloadShelf();
      scheduleBooks();
      msg.textContent=getCloudConfig().token?'':'已保存到本机。连接 GitHub 后将自动上传。';
      $('bkGrid').lastElementChild.scrollIntoView({block:'nearest'});
    }catch(e){
      msg.textContent=e.name==='PasswordException'?'暂不支持加密文件。':'无法添加，请检查 PDF 和浏览器存储空间。';
    }finally{
      $('bkUpload').disabled=false;
      task?.destroy().catch(()=>{});
    }
  }
  async function remove(book){
    if(!book.added)return;
    const cfg=getCloudConfig();
    const scope=book.syncedTo&&book.syncedTo!==cfg.gistId?'此书属于另一存档。重新连接原存档后，删除也会同步。':'同步后，其他设备的书架也会移除它。云端加密分块仍可能保留。';
    if(!confirm('确认移除《'+book.title+'》？'+scope+' 电脑上的原文件会保留。'))return;
    try{
      await storage('remove',book.id,{id:book.id,added:book.added,deleted:true,changed:Math.max(Date.now(),changed(book)+1),edit:crypto.randomUUID(),syncedTo:book.syncedTo||book.pendingFor});
      memory.delete(book.id);
      try{localStorage.removeItem(key(book.id))}catch{}
      await reloadShelf();
      scheduleBooks();
      $('bkMsg').textContent='已移除书籍。';
    }catch{$('bkMsg').textContent='暂时无法移除，请稍后再试。'}
  }
  function shelf(){
    if(activeStudyView==='bookshelf')$('studyCountBadge').textContent=books.length+' 本';
    $('bkGrid').innerHTML=books.map(b=>{
      const d=read(b.id),page=limit(d.page,1,b.pages);
      return `<article class="bk-tile" data-book="${esc(b.id)}">
        <button class="bk-cover" data-open aria-label="打开${esc(b.title)}"><span><img fetchpriority="high" src="${esc(b.cover)}" alt="${esc(b.title)}封面"></span></button>
        <div class="bk-desc"><h3>${esc(b.title)}</h3><p>${esc(label(b))}</p>
          <div class="bk-progress"><span>${d.started?`读到第 ${page} 页`:'尚未阅读'}</span>
          <span>${d.marks.length?icon('bookmark')+' '+d.marks.length+'　':''}共 ${b.pages} 页</span></div>
          <progress aria-label="阅读进度" value="${d.started?page:0}" max="${b.pages}"></progress>
          <div class="bk-actions"><button class="bk-primary" data-open>${d.started?'继续阅读':'开始阅读'}　${icon('arrow-right')}</button>
          <button data-outline>${icon('list')} 目录</button>
          ${b.added?`<button data-remove aria-label="移除本地书籍">${icon('trash')}</button>`:''}</div>
        </div></article>`;
    }).join('');
  }
  async function destination(doc,dest){
    if(typeof dest==='string')dest=await doc.getDestination(dest);
    if(!Array.isArray(dest)||dest[0]==null)return null;
    const index=Number.isInteger(dest[0])?dest[0]:await doc.getPageIndex(dest[0]);
    return index>=0&&index<doc.numPages?index+1:null;
  }
  async function outline(r){
    const parse=items=>Promise.all(items.map(async item=>({
      title:item.title.trim()||'未命名章节',
      page:await destination(r.doc,item.dest).catch(()=>null),kids:await parse(item.items||[])
    })));
    const unpack=arr=>arr.map(([title,page,children])=>({title,page,kids:unpack(children)}));
    const tree=r.edition?unpack(r.edition.tree):await parse(await r.doc.getOutline().catch(()=>null)||[]);
    if(active!==r)return;
    if(!tree.length){
      const step=r.doc.numPages<=40?1:10;
      for(let page=1;page<=r.doc.numPages;page+=step){
        const end=Math.min(page+step-1,r.doc.numPages);
        tree.push({title:`第 ${page}${end===page?'':' – '+end} 页`,page,kids:[]});
      }
      r.fallback=true;
    }
    r.tree=tree;
    const flat=items=>items.flatMap(n=>[n,...flat(n.kids)]);
    r.flat=flat(tree).filter(n=>n.page).sort((a,b)=>a.page-b.page);
    contents(r);
  }
  function contents(r){
    if(!r||r!==active)return;
    const query=$('bkFind').value.trim().toLowerCase();
    const page=r.pos.page;
    $('bkTocTab').setAttribute('aria-pressed',!r.showMarks);
    $('bkMarksTab').setAttribute('aria-pressed',!!r.showMarks);
    $('bkMarksTab').textContent=`书签 ${r.marks.length}`;
    const link=n=>`<button data-goto="${n.page}"><span>${esc(n.title)}</span><em>${n.page}</em></button>`;
    const branch=(items,term)=>items.map((n,i)=>{
      const hit=!term||n.title.toLowerCase().includes(term)||String(n.page)===term;
      const kids=branch(n.kids,hit?'':term);
      if(!hit&&!kids)return '';
      if(!kids)return n.page?link(n):'';
      const expand=term||(n.page<=page&&(!items[i+1]||items[i+1].page>page));
      return `<details ${expand?'open':''}><summary><span>${esc(n.title)}</span><em>${n.page||''}</em></summary>
        <div>${n.page&&n.kids[0]?.page!==n.page?link({title:'本章首页',page:n.page}):''}${kids}</div></details>`;
    }).join('');
    let html='';
    if(r.showMarks){
      html=r.marks.filter(m=>m.title.toLowerCase().includes(query)||String(m.page)===query).map(m=>
        `<div class="bk-markrow">${link(m)}<button data-unmark="${m.page}" aria-label="删除第 ${m.page} 页书签">×</button></div>`).join('');
      if(!r.marks.length)html='<p>点右上角的书签图标，给想回看的页面起个名字。</p>';
    }else if(!r.tree)html='<p>正在读取目录…</p>';
    else html=(r.fallback?'<p>原书未附目录，可按页跳转，也可用书签自建目录。</p>':'')+branch(r.tree,query);
    $('bkToc').innerHTML=html||'<p>没有匹配的条目。</p>';
    highlight(r,true);
  }
  function highlight(r,reveal=false){
    const page=r.pos.page,marked=r.marks.some(m=>m.page===page);
    const mark=$('bkMark');
    mark.setAttribute('aria-pressed',String(marked));
    mark.title=marked?'移除这页书签':'添加书签';
    mark.setAttribute('aria-label',mark.title);
    const toc=$('bkToc');
    toc.querySelectorAll('[aria-current]').forEach(b=>b.removeAttribute('aria-current'));
    const selected=toc.querySelector(`[data-goto="${page}"]`);
    if(selected){
      selected.setAttribute('aria-current','page');
      if(reveal&&!$('bkFind').value&&!$('bkPanel').hidden){
        for(let p=selected.parentElement;p&&p!==toc;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
        selected.scrollIntoView({block:'nearest'});
      }
    }
    $('bkChapter').textContent=r.flat?.findLast(n=>n.page<=page)?.title||'';
  }
  function mark(r,page){
    if(r.marks.some(m=>m.page===page))r.marks=r.marks.filter(m=>m.page!==page);
    else{
      const suggestion=r.flat?.findLast(n=>n.page===page)?.title||`第 ${page} 页`;
      const title=prompt('书签名称',suggestion);
      if(title===null)return;
      r.marks.push({page,title:title.trim().slice(0,120)||suggestion});
      r.marks.sort((a,b)=>a.page-b.page);
    }
    save(r);contents(r);
  }
function controls(r){
    const n=r.pos.page;
    if(document.activeElement!==$('bkPage'))$('bkPage').value=n;
    $('bkSlide').value=n;
    $('bkPrev').disabled=n===1;
    $('bkNext').disabled=n===r.doc.numPages;
    $('bkZoom').textContent=Math.round(100*r.zoom)+'%';
    $('bkMinus').disabled=r.zoom<=.6;
    $('bkPlus').disabled=r.zoom>=3;
    highlight(r);
  }
  function jump(r,page,offset=0,left=0){
    if(r!==active||!r.ready)return;
    r.lastMove=performance.now();
    const n=limit(Math.round(Number(page)||r.pos.page),1,r.doc.numPages);
    const node=r.nodes[n-1],zone=$('bkViewport');
    zone.scrollTop=node.offsetTop-12+limit(offset,0,1)*node.offsetHeight;
    zone.scrollLeft=left*zone.scrollWidth;
    r.pos={page:n,offset,left};
    controls(r);paintVisible(r);saveSoon(r);
  }
  // Progress is independent of screen size and PDF zoom.
  function track(r){
    if(active!==r||!r?.ready||!$('bkDialog').open||!r.width)return;
    const zone=$('bkViewport'),y=zone.scrollTop+12;
    let lo=0,hi=r.nodes.length;
    while(lo+1<hi){
      const mid=(lo+hi)>>1;
      if(r.nodes[mid].offsetTop<=y+1)lo=mid;else hi=mid;
    }
    const node=r.nodes[lo],old=r.pos.page;
    r.pos={page:lo+1,offset:limit((y-node.offsetTop)/node.offsetHeight,0,1),left:zone.scrollLeft/zone.scrollWidth};
    if(old!==lo+1){r.lastMove=performance.now();controls(r)}
    saveSoon(r);
  }
  function dispose(r,node){
    const job=r.rendered.get(node);
    if(!job)return;
    r.rendered.delete(node);
    job.render?.cancel();
    job.text?.cancel();
    clearTimeout(job.previewTimer);
    if(job.image)job.image.removeAttribute('src');
    if(job.canvas)job.canvas.width=job.canvas.height=0;
    node.replaceChildren();
    node.classList.remove('bk-painted');
    job.page?.cleanup();
  }
  function size(r,node,ratio){
    const height=Math.round(r.width*ratio);
    node.style.height=height+'px';
    if(node===r.nodes.at(-1))$('bkPages').style.paddingBottom=Math.max(16,r.height-height)+'px';
  }
  function layout(r){
    if(r!==active||!r?.ready)return;
    const zone=$('bkViewport');
    const width=Math.max(100,Math.floor(Math.min(736,zone.clientWidth-(small()?12:48))*r.zoom));
    if(width===r.width&&r.height===zone.clientHeight)return;
    r.height=zone.clientHeight;
    if(width!==r.width){
      for(const node of r.rendered.keys())dispose(r,node);
      r.width=width;
      $('bkPages').style.width=width+'px';
      r.nodes.forEach(node=>size(r,node,r.ratios.get(node)||r.ratio));
    }else size(r,r.nodes.at(-1),r.ratios.get(r.nodes.at(-1))||r.ratio);
    jump(r,r.pos.page,r.pos.offset,r.pos.left);
  }
  async function links(r,job,viewport,node){
    const items=await job.page.getAnnotations({intent:'display'});
    if(active!==r||job!==r.rendered.get(node))return;
    for(const item of items){
      if(item.subtype!=='Link'||!item.rect)continue;
      const rect=viewport.convertToViewportRectangle(item.rect);
      const a=document.createElement('a');
      if(item.dest){
        a.href='#bookshelf';
        a.title='在书内跳转';
        a.onclick=async e=>{
          e.preventDefault();
          const n=await destination(r.doc,item.dest).catch(()=>null);
          if(n&&active===r)jump(r,n);
        };
      }else if(/^https?:\/\//i.test(item.url)){
        a.href=item.url;a.title=item.url;a.target='_blank';a.rel='noopener noreferrer';
      }else continue;
      a.className='bk-link';
      a.setAttribute('aria-label',a.title);
      Object.assign(a.style,{
        left:100*Math.min(rect[0],rect[2])/viewport.width+'%',
        top:100*Math.min(rect[1],rect[3])/viewport.height+'%',
        width:100*Math.abs(rect[2]-rect[0])/viewport.width+'%',
        height:100*Math.abs(rect[3]-rect[1])/viewport.height+'%'
      });
      node.append(a);
    }
  }
  async function paint(r,node,n){
    const job={};
    r.rendered.set(node,job);
    const alive=()=>r===active&&job===r.rendered.get(node);
    try{
      if(r.edition){
        pageLinks(r,node,n);
        if(!r.doc.getPage||n===1){
          if(n===r.pos.page)pageImage(r,job,node,n);
          else job.previewTimer=setTimeout(()=>{
            if(alive()&&!node.classList.contains('bk-painted'))pageImage(r,job,node,n);
          },130);
        }
        if(!await r.full||!alive())return;
      }
      const page=await r.doc.getPage(n);
      if(!alive())return;
      job.page=page;
      const base=page.getViewport({scale:1});
      const viewport=page.getViewport({scale:r.width/base.width});
      const ratio=base.height/base.width;
      if(Math.abs(ratio-(r.ratios.get(node)||r.ratio))>.0001){
        r.ratios.set(node,ratio);size(r,node,ratio);
        const anchor=r.nodes[r.pos.page-1];
        if(n<=r.pos.page)$('bkViewport').scrollTop=anchor.offsetTop-12+r.pos.offset*anchor.offsetHeight;
      }
      const density=Math.min(Math.max(window.devicePixelRatio,1.6),2.5,Math.sqrt(5500000/(viewport.width*viewport.height)),8192/Math.max(viewport.width,viewport.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.ceil(viewport.width*density);canvas.height=Math.ceil(viewport.height*density);
      job.canvas=canvas;
      canvas.setAttribute('aria-hidden','true');
      job.render=page.render({viewport,canvasContext:canvas.getContext('2d'),transform:[density,0,0,density,0,0]});
      await job.render.promise;
      if(!alive())return;
      node.append(canvas);
      node.classList.add('bk-painted');
      clearTimeout(job.previewTimer);
      job.image?.remove();
      if(!r.edition)links(r,job,viewport,node).catch(()=>{});
      const text=document.createElement('div');
      text.className='bk-text';
      text.style.setProperty('--total-scale-factor',viewport.scale);
      node.append(text);
      try{
        job.text=new lib.TextLayer({textContentSource:page.streamTextContent(),container:text,viewport});
        await job.text.render();
      }catch{text.remove()}
    }catch{
      if(alive()&&r.edition){
        clearTimeout(job.previewTimer);
        if(!job.image?.isConnected)pageImage(r,job,node,n);
        return;
      }
      if(alive())node.innerHTML=`<button class="bk-retry" data-retry="${n}">第 ${n} 页未显示，点此重试</button>`;
    }
  }
  function paintVisible(r){
    if(r!==active||!r?.ready)return;
    const at=r.pos.page-1, zone=$('bkViewport');
    let end=at;
    while(end+1<r.nodes.length&&r.nodes[end+1].offsetTop<zone.scrollTop+zone.clientHeight)end++;
    const start=Math.max(0,at-1);
    end=Math.min(r.nodes.length-1,end+1);
    const keep=new Set(r.nodes.slice(start,end+1));
    for(const node of r.rendered.keys())if(!keep.has(node))dispose(r,node);
    for(const node of [r.nodes[at],...keep]){
      if(!r.rendered.has(node))paint(r,node,Number(node.dataset.page));
    }
  }
  function panel(open){
    $('bkPanel').hidden=!open;
    $('bkShade').hidden=!open||!small();
    $('bkToggle').setAttribute('aria-expanded',String(open));
    if(active?.ready){
      if(open)contents(active);
      layout(active);
    }
  }
  function leave(){
    const r=active;
    if(!r)return;
    track(r);save(r);
    clearTimeout(r.timer);
    const entry=prepared.get(r.book.id);
    if(entry)expire(entry);
    active=null;
    r.observer?.disconnect();
    cancelAnimationFrame(r.frame);
    for(const node of r.rendered.keys())dispose(r,node);
    if(r.blobUrl){
      try{URL.revokeObjectURL(r.blobUrl)}catch{}
    }
    r.task?.destroy().catch(()=>{});
    $('bkDialog').close();
    $('bkPages').replaceChildren();
    $('bkToc').replaceChildren();
    document.body.classList.remove('bk-reading');
    shelf();
    if(!r.book.blob){
      $('bkGrid').querySelector(`[data-book="${r.book.id}"] [data-open]`)?.focus({preventScroll:true});
    }
  }
  async function open(book,show=false){
    if(active)leave();
    const d=read(book.id);
    const startPage=Number.isInteger(book.startPage)&&book.startPage>=1?book.startPage:d.page;
    const startOffset=Number.isInteger(book.startPage)&&book.startPage>=1?0:(d.offset||0);
    const r=active={
      book,marks:d.marks,pos:{page:startPage,offset:startOffset,left:d.left||0},zoom:limit(d.zoom||1,.6,3),
      rendered:new Map(),ratios:new Map(),nodes:[],width:0,ready:false,blobUrl:''
    };
    $('bkName').textContent=book.title;
    const backSpan=$('bkBack')?.querySelector('span');
    if(backSpan)backSpan.textContent=book.backLabel||(book.blob?'返回':'书架');
    $('bkFind').value=$('bkWarn').textContent='';
    $('bkViewport').hidden=$('bkFoot').hidden=true;
    $('bkStatus').hidden=false;
    $('bkStatus').textContent='正在打开书籍…';
    if(book.url){
      $('bkOriginal').hidden=false;
      $('bkOriginal').href=book.url;
    }else if(book.blob){
      r.blobUrl=URL.createObjectURL(book.blob);
      $('bkOriginal').hidden=false;
      $('bkOriginal').href=r.blobUrl;
    }else{
      $('bkOriginal').hidden=true;
      $('bkOriginal').href='#';
    }
    $('bkMark').disabled=$('bkToggle').disabled=true;
    contents(r);
    $('bkChapter').textContent='正在打开正文…';
    document.body.classList.add('bk-reading');
    $('bkDialog').showModal();
    panel(show||!small());
    try{
      if(book.url){
        r.edition=bookIndex[book.id];
        r.doc={numPages:r.edition.pages};
        r.ratio=r.edition.ratio;
        enhance(r);
      }else{
        const [,data]=await Promise.all([engine(),(async()=>new Uint8Array(await (book.blob||await storage('get',book.id)).arrayBuffer()))()]);
        if(active!==r)return;
        r.task=load({data});
        r.doc=await r.task.promise;
        if(active!==r)return;
        const initial=await r.doc.getPage(limit(r.pos.page,1,r.doc.numPages));
        const base=initial.getViewport({scale:1});
        r.ratio=base.height/base.width;
      }
      if(active!==r)return;
      const doc=r.doc;
      $('bkTotal').textContent=doc.numPages;
      $('bkPage').max=$('bkSlide').max=doc.numPages;
      r.nodes=Array.from({length:doc.numPages},(_,i)=>{
        const node=document.createElement('div');
        node.className='bk-sheet';node.dataset.page=i+1;
        node.setAttribute('aria-label',`第 ${i+1} 页`);
        return node;
      });
      $('bkPages').replaceChildren(...r.nodes);
      $('bkStatus').hidden=true;
      $('bkViewport').hidden=$('bkFoot').hidden=false;
      $('bkMark').disabled=$('bkToggle').disabled=false;
      r.ready=true;
      layout(r);
      r.observer=new ResizeObserver(()=>{
        $('bkShade').hidden=$('bkPanel').hidden||!small();
        layout(r);
      });
      r.observer.observe($('bkViewport'));
      outline(r).catch(()=>{if(active===r)$('bkToc').innerHTML='<p>未能加载目录，仍可按页跳转。</p>'});
      if(!show)$('bkViewport').focus({preventScroll:true});
    }catch{
      if(active!==r)return;
      panel(false);
      $('bkChapter').textContent='';
      $('bkStatus').innerHTML='无法打开这本书，请检查网络或文件。<button id="bkAgain">重新打开</button>';
      $('bkAgain').onclick=()=>open(book,show);
    }
  }
function init(){
    $('view-study-bookshelf').innerHTML=`<div class="bk-intro">
      <div><h3>我的藏书</h3><p>打开书籍，自动回到上次读到的位置。进度和书签保存在当前浏览器。</p></div>
      <button id="bkUpload">${icon('plus')} 添加 PDF</button>
      <input type="file" id="bkFile" hidden accept="application/pdf,.pdf">
    </div>
    <div class="lib-sync bk-sync"><span data-library-state role="status">正在检查书架同步设置…</span>
      <button type="button" data-library-now>立即同步</button></div>
    <p id="bkMsg" role="status"></p><div id="bkGrid"></div>
    <p class="bk-note">${icon('lock')} 连接 GitHub 后，已添加和新加入的个人 PDF 自动加密同步。站内书籍、阅读进度和书签不上传。</p>`;
    const btn=(id,label,symbol,text='')=>`<button id="bk${id}" title="${label}" aria-label="${label}">${symbol?icon(symbol):''}${text?`<span>${text}</span>`:''}</button>`;
    document.body.insertAdjacentHTML('beforeend',`<dialog id="bkDialog" aria-labelledby="bkName">
      <div class="bk-head">
        ${btn('Back','返回书架','arrow-left','书架')}
        ${btn('Toggle','显示或收起目录','list','目录')}
        <div class="bk-caption"><b id="bkName"></b><span id="bkChapter"></span></div>
        ${btn('Mark','添加书签','bookmark')}
        <a id="bkOriginal" target="_blank" rel="noopener noreferrer" title="在新窗口打开原版 PDF" aria-label="打开原版 PDF">${icon('arrow-up-right-from-square')}<span>原版 PDF</span></a>
      </div>
      <div class="bk-area">
        <button id="bkShade" aria-label="收起目录" hidden></button>
        <aside id="bkPanel">
          <div class="bk-tabs"><button id="bkTocTab">目录</button><button id="bkMarksTab">书签</button>${btn('Collapse','收起目录','xmark')}</div>
          <input type="search" placeholder="搜索章节、页码或书签" aria-label="搜索当前列表" id="bkFind">
          <nav id="bkToc" aria-label="书籍目录"></nav>
        </aside>
        <div id="bkStatus" role="status"></div>
        <div id="bkViewport" tabindex="0" aria-label="阅读区"><div id="bkPages"></div></div>
      </div>
      <div id="bkWarn" role="status"></div>
      <div id="bkFoot">
        <div class="bk-turn">
          ${btn('Prev','上一页','chevron-left')}
          <form id="bkGo"><input id="bkPage" inputmode="numeric" type="number" min="1" aria-label="页码" required> / <span id="bkTotal"></span></form>
          ${btn('Next','下一页','chevron-right')}
        </div>
        <input id="bkSlide" aria-label="翻到指定页" type="range" min="1" step="1">
        <div class="bk-turn">${btn('Minus','缩小','minus')}${btn('Zoom','恢复适合页宽','','100%')}${btn('Plus','放大','plus')}</div>
      </div></dialog>`);
    shelf();
    reloadShelf().catch(()=>{$('bkMsg').textContent='无法访问本地书库，仍可阅读站内书籍。'});
    $('bkUpload').onclick=()=>$('bkFile').click();
    $('bkFile').onchange=e=>{
      const file=e.target.files[0];e.target.value='';
      if(file)add(file);
    };
    let hover;
    const onIntent=e=>{
      const card=e.target.closest('[data-book]');
      const b=books.find(item=>item.id===card?.dataset.book);
      if(!b?.url||!canWarm()||active)return;
      clearTimeout(hover);
      hover=setTimeout(()=>{if(!active)prefetchPage(b)},e.type==='pointerover'?145:0);
    };
    $('bkGrid').addEventListener('pointerover',onIntent);
    $('bkGrid').addEventListener('pointerdown',onIntent);
    $('bkGrid').addEventListener('focusin',onIntent);
    $('bkGrid').onclick=e=>{
      const btn=e.target.closest('button');
      if(!btn)return;
      const book=books.find(b=>b.id===btn.closest('[data-book]').dataset.book);
      if(btn.hasAttribute('data-remove'))remove(book);else open(book,btn.hasAttribute('data-outline'));
    };
    $('bkBack').onclick=leave;
    $('bkDialog').oncancel=e=>{
      e.preventDefault();
      if(small()&&!$('bkPanel').hidden)panel(false);else leave();
    };
    $('bkToggle').onclick=()=>panel($('bkPanel').hidden);
    $('bkShade').onclick=$('bkCollapse').onclick=()=>panel(false);
    $('bkMark').onclick=()=>mark(active,active.pos.page);
    $('bkFind').oninput=()=>contents(active);
    for(const name of ['Toc','Marks'])$('bk'+name+'Tab').onclick=()=>{
      active.showMarks=name==='Marks';
      $('bkFind').value='';contents(active);
    };
    $('bkToc').onclick=e=>{
      const button=e.target.closest('button');
      if(!button)return;
      if(button.dataset.unmark){mark(active,+button.dataset.unmark);return}
      if(button.dataset.goto){
        if(small())panel(false);
        jump(active,+button.dataset.goto);
      }
    };
    const turn=delta=>jump(active,active.pos.page+delta);
    $('bkPrev').onclick=()=>turn(-1);
    $('bkNext').onclick=()=>turn(1);
    $('bkPage').onfocus=e=>e.target.select();
    $('bkPage').onchange=e=>{
      const value=e.target.valueAsNumber;
      if(Number.isFinite(value))jump(active,value);
      e.target.value=active.pos.page;
    };
    $('bkGo').onsubmit=e=>{
      e.preventDefault();
      const n=$('bkPage').valueAsNumber;
      $('bkPage').blur();jump(active,n);
    };
    $('bkSlide').oninput=e=>jump(active,e.target.valueAsNumber);
    for(const [name,step] of [['Plus',.2],['Minus',-.2],['Zoom',0]])$('bk'+name).onclick=()=>{
      const r=active;
      r.zoom=step?limit(Math.round((r.zoom+step)*10)/10,.6,3):1;
      if(!step)r.pos.left=0;
      layout(r);
    };
    $('bkDialog').onkeydown=e=>{
      if(!active?.ready||e.target.matches('input')||e.ctrlKey||e.metaKey||e.altKey)return;
      if(['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();turn(e.key==='ArrowLeft'?-1:1);
      }
    };
    $('bkViewport').onscroll=()=>{
      const r=active;
      if(!r?.ready)return;
      track(r);
      if(!r.frame)r.frame=requestAnimationFrame(()=>{r.frame=0;paintVisible(r)});
    };
    $('bkPages').onclick=e=>{
      if(!e.target.dataset.retry)return;
      const node=e.target.closest('.bk-sheet');
      dispose(active,node);paintVisible(active);
    };
    const flush=()=>{if(active?.ready){track(active);save(active)}};
    window.addEventListener('pagehide',flush);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
    window.addEventListener('hashchange',()=>{if(active)leave()});
  }
  function openLocal(item,blob){
    open({id:'attachment-'+item.id,blob,title:item.name,backLabel:item.backLabel||'返回',startPage:Number(item.page)||0});
  }
  async function extractPdfText(blob,maxPages=30,maxChars=60000){
    if(!blob)return {numPages:0,pages:[],text:''};
    await engine();
    const data=new Uint8Array(await blob.arrayBuffer());
    const task=load({data});
    try{
      const doc=await task.promise;
      const numPages=doc.numPages||0;
      const limitPages=Math.min(numPages,Math.max(1,maxPages));
      const pages=[];
      let totalChars=0;
      for(let p=1;p<=limitPages&&totalChars<maxChars;p++){
        const page=await doc.getPage(p);
        try{
          const tc=await page.getTextContent();
          let pageBuf='';
          let prevY=null;
          let prevEndX=null;
          let prevFont=10;
          for(const item of tc.items||[]){
            const s=typeof item.str==='string'?item.str:'';
            if(!s)continue;
            const tr=Array.isArray(item.transform)?item.transform:null;
            const x=tr?Number(tr[4]):null;
            const y=tr?Number(tr[5]):null;
            const font=tr?Math.max(Math.abs(Number(tr[0])||0),Math.abs(Number(tr[3])||0),8):10;
            if(prevY!==null&&y!==null&&Math.abs(y-prevY)>4){
              const dy=prevY-y;
              if(dy<-12||dy>Math.max(24,Math.max(prevFont,font)*2.15)){
                pageBuf+='\n\n';
              }else{
                pageBuf+='\n';
              }
            }else if(pageBuf&&!/[\s\n]$/.test(pageBuf)&&!/^[\s,.;:!?，。；：！？、）\])]/.test(s)){
              const lastCh=pageBuf[pageBuf.length-1];
              const firstCh=s[0];
              const gap=(prevEndX!==null&&x!==null)?(x-prevEndX):null;
              const asciiBoundary=/[A-Za-z0-9.,;:!?)\]]/.test(lastCh)&&/[A-Za-z0-9(\[]/.test(firstCh);
              if(gap!==null){
                const threshold=Math.max(1.2,font*0.14);
                if((asciiBoundary&&gap>threshold)||gap>font*0.75)pageBuf+=' ';
              }else if(/[A-Za-z0-9]/.test(lastCh)&&/[A-Za-z0-9]/.test(firstCh)){
                pageBuf+=' ';
              }
            }
            pageBuf+=s;
            prevY=y;
            prevEndX=(x!==null)?(x+(Number(item.width)||0)):null;
            prevFont=font;
          }
          const cleaned=pageBuf
            .replace(/[ \t]+\n/g,'\n')
            .replace(/\n{3,}/g,'\n\n')
            .trim();
          pages.push({page:p,text:cleaned});
          totalChars+=cleaned.length;
        }finally{
          page.cleanup();
        }
      }
      let text=pages.map(p=>p.text).filter(Boolean).join('\n\n').trim();
      if(text.length>maxChars){
        text=text.slice(0,maxChars).replace(/\s+\S*$/,'')+'…';
      }
      return {numPages,pages,text};
    }finally{
      await task.destroy().catch(()=>{});
    }
  }
  // Page geometry, outline and annotations exported from the published PDFs.
  const bookIndex={"futures":{"ratio":1.4075949367088607,"pages":300,"tree":[["封面",1,[]],["按问题查阅",2,[["四条阅读路线",3,[]],["哪些结论值得相信",4,[]],["英文数据与规则入口",5,[]],["论文与研究索引",6,[]]]],["交易机制与利润来源",7,[["赚的是谁的钱",7,[]],["把信息优势和速度分开",8,[]],["读懂合约的一跳",9,[]],["保证金与真实暴露",10,[]],["浮盈为何变成了现金",11,[]],["追加资金的时间顺序",12,[]],["到期前的四个日期",13,[]],["换月差价不是即时亏损",14,[]],["涨跌限制下的退出",15,[]],["时段改变了交易定义",16,[]]]],["盘口、订单流与执行",17,[["从中间价到可成交价",17,[]],["市价单会走过几档",18,[]],["触价为什么没有成交",19,[]],["挂单赚价差的条件",20,[]],["用队列加权估计短时价格",21,[]],["把撤单算进订单流",22,[]],["主动买卖量的盲点",23,[]],["成交量时钟",24,[]],["衡量执行损失",25,[]],["选择执行节奏",26,[]]]],["日内交易假说",27,[["开盘区间突破",27,[]],["区分缺口和开盘买盘",28,[]],["失败突破如何定义",29,[]],["成交量均价偏离",30,[]],["尾盘再平衡假说",31,[]],["低波动之后的扩张",32,[]],["冲击后的回撤速度",33,[]],["把相对价值做成两条腿",34,[]],["领先与滞后的错觉",35,[]],["公告交易的三段路",36,[]]]],["数据与事件日历",37,[["让原始行情可重建",37,[]],["清洗不能删除真正的灾难",38,[]],["连续合约能用在哪里",39,[]],["选择交易月份",40,[]],["读取交易者持仓报告",41,[]],["修订数据与历史现场",42,[]],["石油库存的流量核对",43,[]],["天然气与天气预期",44,[]],["农业供需表的连接方式",45,[]],["利率概率的隐含假设",46,[]]]],["公开量化因子",47,[["趋势信号如何落地",47,[]],["横截面强弱排序",48,[]],["多速度均线的真实分散",49,[]],["期限结构与持有收益",50,[]],["库存是否重复计票",51,[]],["套保者与投机者",52,[]],["价值因子的锚",53,[]],["波动率的记忆",54,[]],["流动性作为准入门槛",55,[]],["把信号合成为仓位",56,[]]]],["期货期权与波动率",57,[["期货期权的权利与义务",57,[]],["平价关系是报价检查器",58,[]],["用 Black–76 看输入",59,[]],["方向敞口会变化",60,[]],["凸性与跳跃",61,[]],["时间价值和隐波",62,[]],["读懂波动率微笑",63,[]],["事件前后如何拆方差",64,[]],["VIX 到底量了什么",65,[]],["交易商对冲流的推断边界",66,[]]]],["策略研究与回测",67,[["先写可被推翻的命题",67,[]],["把回测写成事件顺序",68,[]],["标签决定能学到什么",69,[]],["训练与测试之间留空",70,[]],["走步验证的三个窗口",71,[]],["为什么试得越多越容易赢",72,[]],["一次交易不是一个独立样本",73,[]],["夏普比率里的时钟",74,[]],["成本在哪个位置吃光优势",75,[]],["识别偶然依赖的大赢家",76,[]]]],["仓位与生存风险",77,[["把一笔风险写成现金",77,[]],["胜率与赔率一起看",78,[]],["几何增长与过度下注",79,[]],["相关上升时的集中风险",80,[]],["利率头寸用基点计量",81,[]],["回撤与恢复的非对称",82,[]],["尾部平均损失",83,[]],["波动目标的陷阱",84,[]],["执行故障的紧急处置",85,[]],["账户停止条件",86,[]]]],["交易心态与行动计划",87,[["盘前只做可验证的准备",87,[]],["把观点写成条件句",88,[]],["处理错过行情的冲动",89,[]],["不让亏损决定下一笔",90,[]],["过早止盈与拖延止损",91,[]],["把运气和执行分开",92,[]],["一页交易日志",93,[]],["每周只改一个问题",94,[]],["从模拟到最小风险验证",95,[]],["九十天研究计划",96,[]]]],["英文研究导读",97,[["技能能否延续到下一年",97,[]],["亏损会让人理性退出吗",98,[]],["频繁换手的代价",99,[]],["第一段收益从哪里算起",100,[]],["订单流如何解释价格变化",101,[]],["队列不平衡与下一跳",102,[]],["深档盘口增加了什么",103,[]],["排队耗尽与等待时间",104,[]],["构造可检验的撮合模拟器",105,[]],["为什么连续买单未必带来趋势",106,[]],["大单为什么慢慢进入价格",107,[]],["做市商的仓位影子成本",108,[]],["做市中加入方向判断",109,[]],["建立盘口模型的可比基线",110,[]],["DeepLOB 学到了什么",111,[]],["让模型有权放弃交易",112,[]],["十二个月的时间序列动量",113,[]],["延长样本检验趋势",114,[]],["拆解管理期货收益",115,[]],["价值与动量的共同风险",116,[]],["持有收益的统一定义",117,[]],["杠杆限制与低贝塔",118,[]],["动量何时遭遇急跌",119,[]],["机构成交成本能借用吗",120,[]],["库存背后的商品风险溢价",121,[]],["库存也影响波动率",122,[]],["商品风险分成两层",123,[]],["现货反转与期货延续",124,[]],["原油曲线的预测实验",125,[]],["未平仓量里的经济信息",126,[]],["套保压力的支持证据",127,[]],["持仓排序能增加信息吗",128,[]],["谁从农产品期货获利",129,[]],["商品的长期组合角色",130,[]],["用日内价格估计日风险",131,[]],["用期权组合估计方差价格",132,[]],["方差差额与股票回报",133,[]],["为何波动率曲面会倾斜",134,[]],["风险上升时缩小暴露",135,[]],["发现太多因子之后",136,[]]]],["期权到期损益",137,[["买入看涨",137,[]],["买入看跌",138,[]],["卖出看涨",139,[]],["卖出看跌",140,[]],["牛市看涨价差",141,[]],["熊市看跌价差",142,[]],["买入跨式",143,[]],["买入宽跨式",144,[]],["铁鹰式价差",145,[]],["保护性看跌",146,[]]]],["风险计算实验",147,[["胜率提高值多少钱",147,[]],["滑点与最大手数",148,[]],["回撤越深越难恢复",149,[]],["两条腿会不会一起亏",150,[]],["杠杆上限的作用",151,[]],["反复寻找漂亮曲线",152,[]],["延迟消耗信号",153,[]],["挂单的条件胜率",154,[]],["连续止损的权益路径",155,[]],["强平缺口的双重冲击",156,[]]]],["VIX 历史观察",157,[["指数水平的长期分布",157,[]],["一天能跳多少点",158,[]],["用百分比看同一次跳变",159,[]],["一周尺度的上行尾部",160,[]],["高位之后的下一天",161,[]],["低位是否安全",162,[]],["跳升后的后续反应",163,[]],["周末相隔的风险",164,[]],["一个月内的最高收盘",165,[]],["从近期高点回落多少",166,[]]]],["跨市场对冲实验",167,[["标普500 × 纳斯达克指数",167,[]],["标普500 × 罗素小盘股",168,[]],["德国股指 × 欧元区蓝筹",169,[]],["美国短债 × 美国十年债",170,[]],["美国十年债 × 德国长期国债",171,[]],["黄金 × 白银",172,[]],["WTI 冬季序列 × 布伦特序列",173,[]],["玉米 × 大豆",174,[]],["澳元兑美元 × 新西兰元兑美元",175,[]],["标普500 × VIX 期货",176,[]]]],["图册方法与索引",177,[["先弄清这是什么价格",177,[]],["小时波动和趋势如何算",178,[]],["曲线排序和跨市场检验",179,[]],["四十个品种索引",180,[]]]],["分品种图册",181,[["标普500  /  小时波动",181,[]],["标普500  /  方向延续",182,[]],["标普500  /  曲线分组",183,[]],["纳斯达克指数  /  小时波动",184,[]],["纳斯达克指数  /  方向延续",185,[]],["纳斯达克指数  /  曲线分组",186,[]],["罗素小盘股  /  小时波动",187,[]],["罗素小盘股  /  方向延续",188,[]],["罗素小盘股  /  曲线分组",189,[]],["德国股指  /  小时波动",190,[]],["德国股指  /  方向延续",191,[]],["德国股指  /  曲线分组",192,[]],["欧元区蓝筹  /  小时波动",193,[]],["欧元区蓝筹  /  方向延续",194,[]],["欧元区蓝筹  /  曲线分组",195,[]],["日经225  /  小时波动",196,[]],["日经225  /  方向延续",197,[]],["日经225  /  曲线分组",198,[]],["法国股指  /  小时波动",199,[]],["法国股指  /  方向延续",200,[]],["法国股指  /  曲线分组",201,[]],["荷兰股指  /  小时波动",202,[]],["荷兰股指  /  方向延续",203,[]],["荷兰股指  /  曲线分组",204,[]],["美国短债  /  小时波动",205,[]],["美国短债  /  方向延续",206,[]],["美国短债  /  曲线分组",207,[]],["美国五年债  /  小时波动",208,[]],["美国五年债  /  方向延续",209,[]],["美国五年债  /  曲线分组",210,[]],["美国十年债  /  小时波动",211,[]],["美国十年债  /  方向延续",212,[]],["美国十年债  /  曲线分组",213,[]],["美国长债  /  小时波动",214,[]],["美国长债  /  方向延续",215,[]],["美国长债  /  曲线分组",216,[]],["德国长期国债  /  小时波动",217,[]],["德国长期国债  /  方向延续",218,[]],["德国长期国债  /  曲线分组",219,[]],["德国中期国债  /  小时波动",220,[]],["德国中期国债  /  方向延续",221,[]],["德国中期国债  /  曲线分组",222,[]],["英国国债  /  小时波动",223,[]],["英国国债  /  方向延续",224,[]],["英国国债  /  曲线分组",225,[]],["黄金  /  小时波动",226,[]],["黄金  /  方向延续",227,[]],["黄金  /  曲线分组",228,[]],["白银  /  小时波动",229,[]],["白银  /  方向延续",230,[]],["白银  /  曲线分组",231,[]],["铜  /  小时波动",232,[]],["铜  /  方向延续",233,[]],["铜  /  曲线分组",234,[]],["铂金  /  小时波动",235,[]],["铂金  /  方向延续",236,[]],["铂金  /  曲线分组",237,[]],["WTI 冬季序列  /  小时波动",238,[]],["WTI 冬季序列  /  方向延续",239,[]],["WTI 冬季序列  /  曲线分组",240,[]],["布伦特序列  /  小时波动",241,[]],["布伦特序列  /  方向延续",242,[]],["布伦特序列  /  曲线分组",243,[]],["取暖油  /  小时波动",244,[]],["取暖油  /  方向延续",245,[]],["取暖油  /  曲线分组",246,[]],["低硫柴油  /  小时波动",247,[]],["低硫柴油  /  方向延续",248,[]],["低硫柴油  /  曲线分组",249,[]],["美国天然气  /  小时波动",250,[]],["美国天然气  /  方向延续",251,[]],["美国天然气  /  曲线分组",252,[]],["玉米  /  小时波动",253,[]],["玉米  /  方向延续",254,[]],["玉米  /  曲线分组",255,[]],["小麦  /  小时波动",256,[]],["小麦  /  方向延续",257,[]],["小麦  /  曲线分组",258,[]],["大豆  /  小时波动",259,[]],["大豆  /  方向延续",260,[]],["大豆  /  曲线分组",261,[]],["豆粕  /  小时波动",262,[]],["豆粕  /  方向延续",263,[]],["豆粕  /  曲线分组",264,[]],["豆油  /  小时波动",265,[]],["豆油  /  方向延续",266,[]],["豆油  /  曲线分组",267,[]],["瘦肉猪  /  小时波动",268,[]],["瘦肉猪  /  方向延续",269,[]],["瘦肉猪  /  曲线分组",270,[]],["活牛  /  小时波动",271,[]],["活牛  /  方向延续",272,[]],["活牛  /  曲线分组",273,[]],["欧元兑美元  /  小时波动",274,[]],["欧元兑美元  /  方向延续",275,[]],["欧元兑美元  /  曲线分组",276,[]],["日元兑美元  /  小时波动",277,[]],["日元兑美元  /  方向延续",278,[]],["日元兑美元  /  曲线分组",279,[]],["英镑兑美元  /  小时波动",280,[]],["英镑兑美元  /  方向延续",281,[]],["英镑兑美元  /  曲线分组",282,[]],["澳元兑美元  /  小时波动",283,[]],["澳元兑美元  /  方向延续",284,[]],["澳元兑美元  /  曲线分组",285,[]],["加元兑美元  /  小时波动",286,[]],["加元兑美元  /  方向延续",287,[]],["加元兑美元  /  曲线分组",288,[]],["瑞郎兑美元  /  小时波动",289,[]],["瑞郎兑美元  /  方向延续",290,[]],["瑞郎兑美元  /  曲线分组",291,[]],["新西兰元兑美元  /  小时波动",292,[]],["新西兰元兑美元  /  方向延续",293,[]],["新西兰元兑美元  /  曲线分组",294,[]],["墨西哥比索兑美元  /  小时波动",295,[]],["墨西哥比索兑美元  /  方向延续",296,[]],["墨西哥比索兑美元  /  曲线分组",297,[]],["VIX 期货  /  小时波动",298,[]],["VIX 期货  /  方向延续",299,[]],["VIX 期货  /  曲线分组",300,[]]]]],"links":[[],[[2,658,9406,1671,414],[7,658,1817,8658,342],[17,658,2228,8658,342],[27,658,2640,8658,342],[37,658,3052,8658,342],[47,658,3464,8658,342],[57,658,3876,8658,342],[67,658,4288,8658,342],[77,658,4700,8658,342],[87,658,5112,8658,342],[97,658,5523,8658,342],[137,658,5935,8658,342],[147,658,6347,8658,342],[157,658,6759,8658,342],[167,658,7171,8658,342],[177,658,7583,8658,342],[181,658,7995,8658,342],[3,658,8687,1646,432],[4,2430,8687,1646,432],[5,4203,8687,1646,432],[6,5975,8687,1646,432],[180,7747,8687,1646,432]],[[2,658,9406,1671,414]],[[2,658,9406,1671,414]],[["https://www.cmegroup.com/market-regulation/rulebook.html",658,1835,8658,342],["https://www.cmegroup.com/trading/price-limits.html",658,2254,8658,342],["https://www.cmegroup.com/trading-hours.html",658,2673,8658,342],["https://www.cmegroup.com/market-data/datamine-historical-data.html",658,3092,8658,342],["https://www.cmegroup.com/education/market-by-order-mbo.html",658,3511,8658,342],["https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm",658,3930,8658,342],["https://www.cftc.gov/MarketReports/CommitmentsofTraders/HistoricalCompressed/index.htm",658,4349,8658,342],["https://www.eia.gov/petroleum/supply/weekly/",658,4768,8658,342],["https://ir.eia.gov/ngs/ngs.html",658,5187,8658,342],["https://www.usda.gov/oce/commodity/wasde",658,5606,8658,342],["https://www.bls.gov/schedule/news_release/cpi.htm",658,6025,8658,342],["https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",658,6444,8658,342],["https://fred.stlouisfed.org/docs/api/fred/realtime_period.html",658,6863,8658,342],["https://www.newyorkfed.org/markets/reference-rates/sofr",658,7282,8658,342],["https://www.cboe.com/tradable_products/vix/vix_futures/specifications/",658,7701,8658,342],["https://www.cboe.com/tradable_products/vix/vix_historical_data/",658,8121,8658,342],["https://www.nfa.futures.org/investors/investor-resources/index.html",658,8540,8658,342],[2,658,9406,1671,414]],[[2,658,9406,1671,414],[97,658,1871,4203,306],[98,658,2232,4203,306],[99,658,2594,4203,306],[100,658,2955,4203,306],[101,658,3317,4203,306],[102,658,3678,4203,306],[103,658,4040,4203,306],[104,658,4401,4203,306],[105,658,4763,4203,306],[106,658,5124,4203,306],[107,658,5486,4203,306],[108,658,5847,4203,306],[109,658,6209,4203,306],[110,658,6570,4203,306],[111,658,6932,4203,306],[112,658,7293,4203,306],[113,658,7655,4203,306],[114,658,8016,4203,306],[115,658,8378,4203,306],[116,658,8739,4203,306],[117,5089,1871,4203,306],[118,5089,2232,4203,306],[119,5089,2594,4203,306],[120,5089,2955,4203,306],[121,5089,3317,4203,306],[122,5089,3678,4203,306],[123,5089,4040,4203,306],[124,5089,4401,4203,306],[125,5089,4763,4203,306],[126,5089,5124,4203,306],[127,5089,5486,4203,306],[128,5089,5847,4203,306],[129,5089,6209,4203,306],[130,5089,6570,4203,306],[131,5089,6932,4203,306],[132,5089,7293,4203,306],[133,5089,7655,4203,306],[134,5089,8016,4203,306],[135,5089,8378,4203,306],[136,5089,8739,4203,306]],[["https://ideas.repec.org/a/oup/rfinst/v5y1992i4p637-67.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/jfinec/v129y2018i2p394-414.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/introduction-to-futures/tick-movements-understanding-how-they-work.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/introduction-to-futures/calculating-futures-contract-profit-or-loss.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/introduction-to-futures/mark-to-market.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/oup/rfinst/v22y2009i6p2201-2238.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/introduction-to-futures/understanding-futures-expiration-contract-roll.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/introduction-to-futures/understanding-futures-expiration-contract-roll.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/trading/price-limits.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/trading-hours.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1011.6402",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/market-by-order-mbo.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/market-by-order-mbo.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1105.3115",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1512.03492",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1011.6402",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/0809.0822",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1705.03233",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Working-Paper/Trading-Costs",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Working-Paper/Trading-Costs",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/jfinec/v129y2018i2p394-414.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/jfinec/v129y2018i2p394-414.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/cond-mat/0307332",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Working-Paper/Trading-Costs",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/jfinec/v129y2018i2p394-414.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/ecm/emetrp/v71y2003i2p579-625.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/cond-mat/0307332",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Value-and-Momentum-Everywhere",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1907.06230",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.bls.gov/schedule/news_release/cpi.htm",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/market-data/datamine-historical-data.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/market-data/datamine-historical-data.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/introduction-to-futures/understanding-futures-expiration-contract-roll.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/introduction-to-futures/understanding-futures-expiration-contract-roll.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm",658,8849,8684,450],[2,658,9406,1671,414]],[["https://fred.stlouisfed.org/docs/api/fred/realtime_period.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.eia.gov/petroleum/supply/weekly/",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ir.eia.gov/ngs/ngs.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.usda.gov/oce/commodity/wasde",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/markets/interest-rates/cme-fedwatch-tool.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Time-Series-Momentum",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Momentum-Crashes",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Demystifying-Managed-Futures",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Carry",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/13249.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/jbfina/v37y2013i7p2652-2664.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Value-and-Momentum-Everywhere",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/ecm/emetrp/v71y2003i2p579-625.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/oup/rfinst/v22y2009i6p2201-2238.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Demystifying-Managed-Futures",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/market-regulation/rulebook.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/option-greeks.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/jfinec/v3y1976i1-2p167-179.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/option-greeks.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.optionseducation.org/advancedconcepts/volatility-the-greeks",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.optionseducation.org/advancedconcepts/volatility-the-greeks",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/oup/rfinst/v6y1993i2p327-43.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/oup/rfinst/v22y2009i3p1311-1341.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cboe.com/tradable_products/vix/faqs/",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.optionseducation.org/advancedconcepts/volatility-the-greeks",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/jfinec/v129y2018i2p394-414.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/market-by-order-mbo.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1512.03492",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1705.03233",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/20592.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/20592.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/ecm/emetrp/v71y2003i2p579-625.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/22208.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Working-Paper/Trading-Costs",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/A-Century-of-Evidence-on-Trend-Following-Investing",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/introduction-to-futures/calculating-futures-contract-profit-or-loss.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Working-Paper/Trading-Costs",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/22208.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Value-and-Momentum-Everywhere",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/market-regulation/rulebook.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/22208.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/clearing/risk-management/span-overview.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/22208.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.nfa.futures.org/investors/investor-resources/index.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.nfa.futures.org/investors/investor-resources/index.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/trading-hours.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/jfinec/v129y2018i2p394-414.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://faculty.haas.berkeley.edu/odean/papers/Day%20Traders/Day%20Trading%20and%20Learning%20110217.pdf",658,8849,8684,450],[2,658,9406,1671,414]],[["https://faculty.haas.berkeley.edu/odean/papers/Day%20Traders/Day%20Trading%20and%20Learning%20110217.pdf",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/bla/jfinan/v55y2000i2p773-806.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/finmar/v18y2014icp1-24.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Working-Paper/Trading-Costs",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1811.10041",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.nfa.futures.org/investors/investor-resources/index.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/20592.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/finmar/v18y2014icp1-24.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://faculty.haas.berkeley.edu/odean/papers/Day%20Traders/Day%20Trading%20and%20Learning%20110217.pdf",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/bla/jfinan/v55y2000i2p773-806.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/jfinec/v129y2018i2p394-414.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1011.6402",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1512.03492",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1907.06230",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1104.4596",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1312.0563",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/cond-mat/0307332",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/0809.0822",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1105.3115",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1206.4810",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1705.03233",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1808.03668",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1811.10041",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Time-Series-Momentum",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/A-Century-of-Evidence-on-Trend-Following-Investing",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Demystifying-Managed-Futures",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Value-and-Momentum-Everywhere",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Carry",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Betting-Against-Beta",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Momentum-Crashes",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Working-Paper/Trading-Costs",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/13249.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/ecmode/v29y2012i6p2651-2663.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/bla/jfinan/v69y2014i1p453-482.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/jocoma/v3y2016i1p39-53.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/eneeco/v100y2021ics0140988321002565.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/jfinec/v105y2012i3p473-490.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/oup/rfinst/v5y1992i4p637-67.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/eee/jbfina/v37y2013i7p2652-2664.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/wly/apecpp/v42y2020i4p611-652.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/10595.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/ecm/emetrp/v71y2003i2p579-625.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/oup/rfinst/v22y2009i3p1311-1341.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/oup/rfinst/v22y2009i11p4463-4492.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/oup/rfinst/v6y1993i2p327-43.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/22208.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/20592.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/option-greeks.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/option-greeks.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/option-greeks.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/option-greeks.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/option-greeks.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/option-greeks.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/option-greeks.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/option-greeks.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/option-greeks.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/option-greeks.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Working-Paper/Trading-Costs",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/introduction-to-futures/calculating-futures-contract-profit-or-loss.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/22208.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.aqr.com/Insights/Research/Journal-Article/Value-and-Momentum-Everywhere",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/22208.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/p/nbr/nberwo/20592.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1011.6402",658,8849,8684,450],[2,658,9406,1671,414]],[["https://arxiv.org/abs/1312.0563",658,8849,8684,450],[2,658,9406,1671,414]],[["https://www.cmegroup.com/education/courses/introduction-to-futures/calculating-futures-contract-profit-or-loss.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://ideas.repec.org/a/oup/rfinst/v22y2009i6p2201-2238.html",658,8849,8684,450],[2,658,9406,1671,414]],[["https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv",658,8849,8684,450],[2,658,9406,1671,414]],[["https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv",658,8849,8684,450],[2,658,9406,1671,414]],[["https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv",658,8849,8684,450],[2,658,9406,1671,414]],[["https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv",658,8849,8684,450],[2,658,9406,1671,414]],[["https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv",658,8849,8684,450],[2,658,9406,1671,414]],[["https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv",658,8849,8684,450],[2,658,9406,1671,414]],[["https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv",658,8849,8684,450],[2,658,9406,1671,414]],[["https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv",658,8849,8684,450],[2,658,9406,1671,414]],[["https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv",658,8849,8684,450],[2,658,9406,1671,414]],[["https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv",658,8849,8684,450],[2,658,9406,1671,414]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SP500.csv",658,8867,4127,432],["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/NASDAQ.csv",4962,8867,4127,432],[2,658,9406,1671,414]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SP500.csv",658,8867,4127,432],["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/RUSSELL.csv",4962,8867,4127,432],[2,658,9406,1671,414]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/DAX.csv",658,8867,4127,432],["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/EUROSTX.csv",4962,8867,4127,432],[2,658,9406,1671,414]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US2.csv",658,8867,4127,432],["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US10.csv",4962,8867,4127,432],[2,658,9406,1671,414]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US10.csv",658,8867,4127,432],["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/BUND.csv",4962,8867,4127,432],[2,658,9406,1671,414]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GOLD.csv",658,8867,4127,432],["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SILVER.csv",4962,8867,4127,432],[2,658,9406,1671,414]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CRUDE_W.csv",658,8867,4127,432],["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/BRENT_W.csv",4962,8867,4127,432],[2,658,9406,1671,414]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CORN.csv",658,8867,4127,432],["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SOYBEAN.csv",4962,8867,4127,432],[2,658,9406,1671,414]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/AUD.csv",658,8867,4127,432],["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/NZD.csv",4962,8867,4127,432],[2,658,9406,1671,414]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SP500.csv",658,8867,4127,432],["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/VIX.csv",4962,8867,4127,432],[2,658,9406,1671,414]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/csvconfig/instrumentconfig.csv",658,8849,8684,450],[2,658,9406,1671,414]],[[2,658,9406,1671,414]],[[2,658,9406,1671,414]],[[2,658,9406,1671,414],[181,658,1871,4203,306],[184,658,2232,4203,306],[187,658,2594,4203,306],[190,658,2955,4203,306],[193,658,3317,4203,306],[196,658,3678,4203,306],[199,658,4040,4203,306],[202,658,4401,4203,306],[205,658,4763,4203,306],[208,658,5124,4203,306],[211,658,5486,4203,306],[214,658,5847,4203,306],[217,658,6209,4203,306],[220,658,6570,4203,306],[223,658,6932,4203,306],[226,658,7293,4203,306],[229,658,7655,4203,306],[232,658,8016,4203,306],[235,658,8378,4203,306],[238,658,8739,4203,306],[241,5089,1871,4203,306],[244,5089,2232,4203,306],[247,5089,2594,4203,306],[250,5089,2955,4203,306],[253,5089,3317,4203,306],[256,5089,3678,4203,306],[259,5089,4040,4203,306],[262,5089,4401,4203,306],[265,5089,4763,4203,306],[268,5089,5124,4203,306],[271,5089,5486,4203,306],[274,5089,5847,4203,306],[277,5089,6209,4203,306],[280,5089,6570,4203,306],[283,5089,6932,4203,306],[286,5089,7293,4203,306],[289,5089,7655,4203,306],[292,5089,8016,4203,306],[295,5089,8378,4203,306],[298,5089,8739,4203,306]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SP500.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SP500.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SP500.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/NASDAQ.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/NASDAQ.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/NASDAQ.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/RUSSELL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/RUSSELL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/RUSSELL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/DAX.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/DAX.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/DAX.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/EUROSTX.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/EUROSTX.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/EUROSTX.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/NIKKEI.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/NIKKEI.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/NIKKEI.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CAC.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CAC.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CAC.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/AEX.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/AEX.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/AEX.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US2.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US2.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US2.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US5.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US5.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US5.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US10.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US10.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US10.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US20.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US20.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/US20.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/BUND.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/BUND.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/BUND.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/BOBL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/BOBL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/BOBL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GILT.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GILT.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GILT.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GOLD.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GOLD.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GOLD.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SILVER.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SILVER.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SILVER.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/COPPER.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/COPPER.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/COPPER.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/PLAT.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/PLAT.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/PLAT.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CRUDE_W.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CRUDE_W.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CRUDE_W.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/BRENT_W.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/BRENT_W.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/BRENT_W.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/HEATOIL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/HEATOIL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/HEATOIL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GASOIL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GASOIL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GASOIL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GAS_US.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GAS_US.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GAS_US.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CORN.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CORN.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CORN.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/WHEAT.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/WHEAT.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/WHEAT.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SOYBEAN.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SOYBEAN.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SOYBEAN.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SOYMEAL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SOYMEAL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SOYMEAL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SOYOIL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SOYOIL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/SOYOIL.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/LEANHOG.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/LEANHOG.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/LEANHOG.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/LIVECOW.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/LIVECOW.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/LIVECOW.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/EUR.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/EUR.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/EUR.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/JPY.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/JPY.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/JPY.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GBP.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GBP.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/GBP.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/AUD.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/AUD.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/AUD.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CAD.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CAD.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CAD.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CHF.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CHF.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/CHF.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/NZD.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/NZD.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/NZD.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/MXP.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/MXP.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/MXP.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/VIX.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/VIX.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]],[["https://raw.githubusercontent.com/robcarver17/pysystemtrade/master/data/futures/multiple_prices_csv/VIX.csv",658,8849,8684,450],[2,658,9406,1671,414],[177,7342,8867,1975,432]]]},"playbook":{"ratio":1.4078245406046237,"pages":13,"tree":[["封面",1,[]],["开盘",2,[["开盘区间突破后回踩",2,[]],["高开失守，先看缺口中点",3,[]]]],["顺势",4,[["上升趋势首次回踩 VWAP",4,[]],["急跌后的小平台再破位",5,[]]]],["区间",6,[["刺破前低后收回",6,[]],["价值区外站不住，回看成交中心",7,[]]]],["订单流",8,[["主动买入很多，价格却不涨",8,[]],["卖单打不穿，买盘反复补回",9,[]]]],["期权",10,[["看涨墙上方站稳再回踩",10,[]],["正 Gamma 假设下的区间回归",11,[]]]],["消息",12,[["数据公布后，等第二次推进",12,[]],["冲高回到消息前区间",13,[]]]]],"links":[[],[["https://arxiv.org/abs/2605.04004v3",593,9026,5779,197]],[["https://doi.org/10.1016/j.finr.2026.100192",593,8868,5983,197]],[["https://doi.org/10.2139/ssrn.7558660",593,9026,5372,197]],[["https://arxiv.org/abs/2607.01550v1",593,9026,5779,197]],[["https://doi.org/10.21511/imfi.23(4).2026.25",593,9026,5372,197]],[["https://doi.org/10.2139/ssrn.6350238",593,9026,5983,197]],[["https://doi.org/10.2139/ssrn.7728562",593,9026,7002,197]],[["https://arxiv.org/abs/2609.18019v1",593,9026,5372,197]],[["https://doi.org/10.2139/ssrn.7764658",593,9026,6595,197]],[["https://doi.org/10.2139/ssrn.7131778",593,8868,6280,197]],[["https://doi.org/10.2139/ssrn.7412318",593,9026,5576,197]],[["https://doi.org/10.2139/ssrn.7785419",593,9026,5372,197]]]},"factors":{"ratio":1.4078245406046237,"pages":35,"tree":[["封面",1,[]],["期货溢价",2,[["时间序列动量",2,[]],["横截面动量",3,[]],["期限结构与展期收益",4,[]],["基差动量",5,[]],["动量与期限结构双重排序",6,[]],["长期价值与反转",7,[]],["库存稀缺度",8,[]],["总持仓增长",9,[]],["收益偏度",10,[]],["低贝塔效应",11,[]]]],["需复核",12,[["商业套保压力",12,[]],["日历季节性",13,[]],["非流动性溢价",14,[]],["首尾半小时动量",15,[]]]],["盘中观察",16,[["相对成交量",16,[]],["成交均价偏离",17,[]],["主动成交差",18,[]],["订单流不平衡",19,[]],["最优档队列倾斜",20,[]],["突破失败与影线",21,[]],["距期权墙的距离",22,[]],["Gamma 加权看跌看涨比",23,[]]]],["风险与成本",24,[["买卖价差与深度",24,[]],["伦敦时段振幅",25,[]],["均线距离与真实波幅",26,[]],["方差风险溢价",27,[]],["净 Gamma 敞口估计",28,[]],["公告前隐含波幅",29,[]]]],["股票风格",30,[["市场超额收益",30,[]],["规模",31,[]],["账面市值比",32,[]],["经营盈利能力",33,[]],["保守投资",34,[]],["综合质量",35,[]]]]],"links":[[],[["https://www.aqr.com/Insights/Research/Journal-Article/Time-Series-Momentum",593,8934,1630,250]],[["https://www.sciencedirect.com/science/article/pii/S037842660700026X",593,8592,1630,250]],[["https://www.sciencedirect.com/science/article/pii/S0304405X17302908",593,8855,889,250],["https://www.nber.org/papers/w13249",1778,8855,1852,250]],[["https://onlinelibrary.wiley.com/doi/10.1111/jofi.12738",593,8934,1186,250],["https://www.sciencedirect.com/science/article/pii/S1544612321000787",2075,8934,1834,250]],[["https://www.sciencedirect.com/science/article/abs/pii/S0378426610001354",593,8934,1852,250]],[["https://www.aqr.com/insights/research/journal-article/value-and-momentum-everywhere",593,8934,1408,250],["https://www.aqr.com/-/media/AQR/Documents/Insights/Journal-Article/JOIM-Investing-With-Style.pdf#page=10",2297,8934,1852,250]],[["https://www.nber.org/papers/w13249",593,8592,1852,250]],[["https://www.nber.org/papers/w16712",593,8934,1630,250]],[["https://www.sciencedirect.com/science/article/abs/pii/S0378426617301504",593,8934,1630,250]],[["https://www.aqr.com/insights/research/journal-article/betting-against-beta",593,8934,1408,250]],[["https://pure.uvt.nl/ws/files/377514/nijman_hedging.pdf#page=1",593,8934,1852,250],["https://www.nber.org/papers/w13249",2742,8934,1852,250],["https://www.cftc.gov/MarketReports/CommitmentsofTraders/AbouttheCOTReports/index.htm",4890,8934,1797,250]],[["https://www.nber.org/papers/w20815",593,8934,1630,250],["https://arxiv.org/abs/2609.12227v1",2519,8934,1834,250]],[["https://www.tandfonline.com/doi/full/10.1080/14697688.2017.1312506",593,8934,1630,250],["https://www.cmegroup.com/education/articles-and-reports/understanding-the-cme-liquidity-tool-methodology",2519,8934,1964,250]],[["https://www.sciencedirect.com/science/article/pii/S0304405X18301351",593,8592,1186,250],["https://arxiv.org/abs/2605.04004v3",2075,8592,1834,250]],[["https://arxiv.org/abs/2605.11423v3",593,8934,1630,250]],[["https://www.cmegroup.com/education/courses/introduction-to-equity-index-products/understanding-equity-index-daily-and-final-settlement",593,8934,1741,250],["https://doi.org/10.2139/ssrn.7558660",2630,8934,1926,250]],[["https://doi.org/10.2139/ssrn.7728562",593,8934,1945,250],["https://doi.org/10.2139/ssrn.7067778",2834,8934,2297,250]],[["https://arxiv.org/abs/1011.6402",593,8934,1408,250],["https://doi.org/10.2139/ssrn.7067778",2297,8934,2278,250]],[["https://arxiv.org/abs/1512.03492",593,8934,1408,250],["https://doi.org/10.2139/ssrn.7067778",2297,8934,2278,250]],[["https://doi.org/10.21511/imfi.23(4).2026.25",593,8934,1630,250]],[["https://doi.org/10.2139/ssrn.7764658",593,8934,1852,250]],[["https://doi.org/10.2139/ssrn.7339718",593,8934,2297,250]],[["https://www.cmegroup.com/education/articles-and-reports/understanding-the-cme-liquidity-tool-methodology",593,8934,1964,250]],[["https://doi.org/10.1016/j.finr.2026.100192",593,8934,2297,250]],[["https://doi.org/10.2139/ssrn.7558660",593,8934,1908,250]],[["https://academic.oup.com/rfs/article-abstract/22/11/4463/1565787",593,8934,1630,250]],[["https://doi.org/10.2139/ssrn.7718000",593,8934,1945,250],["https://doi.org/10.2139/ssrn.7764658",2834,8934,1852,250]],[["https://doi.org/10.2139/ssrn.7412318",593,8934,1852,250]],[["https://mba.tuck.dartmouth.edu/pages/faculty/Ken.French/Data_Library/f-f_5_factors_2x3.html",593,8934,2001,250],["https://www.sciencedirect.com/science/article/pii/S0304405X14002323",2890,8934,1389,250]],[["https://mba.tuck.dartmouth.edu/pages/faculty/Ken.French/Data_Library/f-f_5_factors_2x3.html",593,8934,2001,250],["https://www.sciencedirect.com/science/article/pii/S0304405X14002323",2890,8934,1389,250]],[["https://mba.tuck.dartmouth.edu/pages/faculty/Ken.French/Data_Library/f-f_5_factors_2x3.html",593,8934,2001,250],["https://www.sciencedirect.com/science/article/pii/S0304405X14002323",2890,8934,1389,250]],[["https://mba.tuck.dartmouth.edu/pages/faculty/Ken.French/Data_Library/f-f_5_factors_2x3.html",593,8934,2001,250],["https://www.sciencedirect.com/science/article/pii/S0304405X14002323",2890,8934,1389,250]],[["https://mba.tuck.dartmouth.edu/pages/faculty/Ken.French/Data_Library/f-f_5_factors_2x3.html",593,8934,2001,250],["https://www.sciencedirect.com/science/article/pii/S0304405X14002323",2890,8934,1389,250]],[["https://www.aqr.com/insights/research/working-paper/quality-minus-junk",593,8934,1186,250]]]}};
  return {init,warm,openLocal,extractPdfText,syncStore,get count(){return books.length}};
})();
