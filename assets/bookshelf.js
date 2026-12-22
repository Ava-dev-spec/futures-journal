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
  // Files stay on this device. Do not mix them into the journal backup.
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
      if(action==='remove'){catalog.delete(id);files.delete(id)}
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
      engineLoading??=import('./pdfjs/pdf.min.js').catch(err=>{engineLoading=null;throw err});
      lib=await engineLoading;
      lib.GlobalWorkerOptions.workerSrc=new URL('./assets/pdfjs/pdf.worker.min.js',document.baseURI).href;
    }
    if(!pdfWorker||pdfWorker.destroyed)pdfWorker=new lib.PDFWorker();
  }
  async function cachedPDF(book){
    const url=resource(book);
    let cache,response;
    try{
      cache=await caches.open(cacheName);
      response=await cache.match(url);
    }catch{}
    if(!response){
      response=await fetch(url,{cache:'force-cache'});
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
    prepare(last).catch(()=>{});
  }
  // Only published books get an instant visual preview. Private files stay in IndexedDB.
  function previewKey(book){return new URL(book.url+'?preview='+version,document.baseURI).href}
  function rememberPreview(r){
    if(!r.ready||!r.book.url||r.pos.page===1)return;
    const canvas=r.rendered.get(r.nodes[r.pos.page-1])?.canvas;
    if(!canvas?.width||!r.nodes[r.pos.page-1].classList.contains('bk-painted'))return;
    const page=r.pos.page;
    canvas.toBlob(blob=>{
      if(blob&&window.caches)caches.open(cacheName).then(c=>c.put(previewKey(r.book),new Response(blob,{headers:{'X-Page':String(page),'Content-Type':'image/webp'}}))).catch(()=>{});
    },'image/webp',.87);
  }
  async function preview(r){
    if(!r.book.url)return;
    const n=r.pos.page;
    let src=r.book.cover;
    if(n!==1){
      const cache=await caches.open(cacheName);
      const resp=await cache.match(previewKey(r.book));
      if(!resp||resp.headers.get('X-Page')!==String(n)||active!==r)return;
      const blob=await resp.blob();
      if(active!==r||r.hasPage)return;
      src=r.thumbUrl=URL.createObjectURL(blob);
    }
    if(active!==r||r.hasPage)return;
    const box=$('bkPreview'),img=document.createElement('img');
    img.src=src;img.alt=`第 ${n} 页预览`;
    img.style.width=Math.max(100,Math.floor(Math.min(736,box.parentElement.clientWidth-(small()?12:48)-(small()||$('bkPanel').hidden?0:298))*r.zoom))+'px';
    img.style.transform=`translate(-${100*r.pos.left}%, -${100*r.pos.offset}%)`;
    box.replaceChildren(img);
    box.hidden=false;
  }
  function finishPreview(r){
    if(r!==active)return;
    r.hasPage=true;
    $('bkPreview').hidden=true;
    $('bkPreview').replaceChildren();
    if(r.thumbUrl)URL.revokeObjectURL(r.thumbUrl);
  }
  function load(source){
    const root=new URL('./assets/pdfjs/',document.baseURI).href;
    return lib.getDocument({...source,worker:pdfWorker,cMapUrl:root+'cmaps/',cMapPacked:true,
      standardFontDataUrl:root+'standard_fonts/',wasmUrl:root+'wasm/',isEvalSupported:false,enableXfa:false});
  }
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
      const first=await doc.getPage(1),base=first.getViewport({scale:1});
      const viewport=first.getViewport({scale:640/Math.max(base.width,base.height)});
      const canvas=document.createElement('canvas');
      canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      await first.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
      const book={id,title:file.name.replace(/\.pdf$/i,''),pages:doc.numPages,cover:canvas.toDataURL('image/jpeg',.88),added:Date.now(),label:'本地 PDF · 仅当前浏览器'};
      await storage('put',id,book,file);
      books.push(book);shelf();
      msg.textContent='已加入本地书架。清除网站数据会移除本地书籍，请保留原文件。';
      $('bkGrid').lastElementChild.scrollIntoView({block:'nearest'});
    }catch(e){
      msg.textContent=e.name==='PasswordException'?'暂不支持加密文件。':'无法添加，请检查 PDF 和浏览器存储空间。';
    }finally{
      $('bkUpload').disabled=false;
      task?.destroy().catch(()=>{});
    }
  }
  async function remove(book){
    if(!book.added||!confirm(`从本地书架移除《${book.title}》及阅读进度？电脑上的原文件会保留。`))return;
    try{
      await storage('remove',book.id);
      memory.delete(book.id);
      try{localStorage.removeItem(key(book.id))}catch{}
      books.splice(books.indexOf(book),1);shelf();
      $('bkMsg').textContent='已移除本地书籍。';
    }catch{$('bkMsg').textContent='暂时无法移除，请稍后再试。'}
  }
  function shelf(){
    if(activeStudyView==='bookshelf')$('studyCountBadge').textContent=books.length+' 本';
    $('bkGrid').innerHTML=books.map(b=>{
      const d=read(b.id),page=limit(d.page,1,b.pages);
      return `<article class="bk-tile" data-book="${esc(b.id)}">
        <button class="bk-cover" data-open aria-label="打开${esc(b.title)}"><span><img src="${esc(b.cover)}" alt="${esc(b.title)}封面"></span></button>
        <div class="bk-desc"><h3>${esc(b.title)}</h3><p>${esc(b.label)}</p>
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
    const tree=await parse(await r.doc.getOutline().catch(()=>null)||[]);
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
    if(old!==lo+1)controls(r);
    saveSoon(r);
  }
  function dispose(r,node){
    const job=r.rendered.get(node);
    if(!job)return;
    r.rendered.delete(node);
    job.render?.cancel();
    job.text?.cancel();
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
      if(n===r.pos.page)finishPreview(r);
      links(r,job,viewport,node).catch(()=>{});
      const text=document.createElement('div');
      text.className='bk-text';
      text.style.setProperty('--total-scale-factor',viewport.scale);
      node.append(text);
      try{
        job.text=new lib.TextLayer({textContentSource:page.streamTextContent(),container:text,viewport});
        await job.text.render();
      }catch{text.remove()}
    }catch{
      if(alive()&&n===r.pos.page)finishPreview(r);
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
    rememberPreview(r);
    finishPreview(r);
    const entry=prepared.get(r.book.id);
    if(entry)expire(entry);
    active=null;
    r.observer?.disconnect();
    cancelAnimationFrame(r.frame);
    for(const node of r.rendered.keys())dispose(r,node);
    r.task?.destroy().catch(()=>{});
    $('bkDialog').close();
    $('bkPages').replaceChildren();
    $('bkToc').replaceChildren();
    document.body.classList.remove('bk-reading');
    shelf();
    $('bkGrid').querySelector(`[data-book="${r.book.id}"] [data-open]`)?.focus({preventScroll:true});
  }
  async function open(book,show=false){
    if(active)leave();
    const d=read(book.id);
    const r=active={
      book,marks:d.marks,pos:{page:d.page,offset:d.offset||0,left:d.left||0},zoom:limit(d.zoom||1,.6,3),
      rendered:new Map(),ratios:new Map(),nodes:[],width:0,ready:false
    };
    $('bkName').textContent=book.title;
    $('bkFind').value=$('bkWarn').textContent='';
    $('bkViewport').hidden=$('bkFoot').hidden=true;
    $('bkStatus').hidden=false;
    $('bkStatus').textContent='正在打开书籍…';
    $('bkOriginal').hidden=!book.url;
    $('bkOriginal').href=book.url||'#';
    $('bkMark').disabled=$('bkToggle').disabled=true;
    contents(r);
    $('bkChapter').textContent='正在打开正文…';
    document.body.classList.add('bk-reading');
    $('bkDialog').showModal();
    panel(show||!small());
    try{
      preview(r).catch(()=>{});
      if(book.url){
        r.doc=await prepare(book);
      }else{
        const [,data]=await Promise.all([engine(),(async()=>new Uint8Array(await (book.blob||await storage('get',book.id)).arrayBuffer()))()]);
        if(active!==r)return;
        r.task=load({data});
        r.doc=await r.task.promise;
      }
      if(active!==r)return;
      const doc=r.doc;
      const initial=await doc.getPage(limit(r.pos.page,1,doc.numPages));
      if(active!==r)return;
      const base=initial.getViewport({scale:1});
      r.ratio=base.height/base.width;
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
      finishPreview(r);
      panel(false);
      $('bkChapter').textContent='';
      $('bkStatus').innerHTML='无法打开这本书，请检查网络或文件。<button id="bkAgain">重新打开</button>';
      $('bkAgain').onclick=()=>open(book,show);
    }
  }
function init(){
    $('view-study-bookshelf').innerHTML=`<div class="bk-intro">
      <div><h3>我的藏书</h3><p>打开书籍，自动回到上次读到的位置。进度和书签保存在当前浏览器。</p></div>
      <button id="bkUpload">${icon('plus')} 添加本地 PDF</button>
      <input type="file" id="bkFile" hidden accept="application/pdf,.pdf">
    </div><p id="bkMsg" role="status"></p><div id="bkGrid"></div>
    <p class="bk-note">${icon('lock')} 自己添加的书只保存在这台设备上，不上传到网站或云端。</p>`;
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
        <div id="bkPreview" hidden></div>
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
    storage('list').then(items=>{
      books.push(...items.sort((a,b)=>a.added-b.added).filter(item=>!books.some(b=>b.id===item.id)));
      shelf();
    }).catch(()=>{$('bkMsg').textContent='无法访问本地书库，仍可阅读站内书籍。'});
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
      hover=setTimeout(()=>{if(!active)prepare(b).catch(()=>{})},e.type==='pointerover'?145:0);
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
      if(!r.hasPage&&r.nodes[r.pos.page-1].classList.contains('bk-painted'))finishPreview(r);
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
    open({id:'attachment-'+item.id,blob,title:item.name});
  }
  return {init,warm,openLocal,get count(){return books.length}};
})();
