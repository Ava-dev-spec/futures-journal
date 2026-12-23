const FileLibrary = (() => {
  const labels={backtests:'量化回测',thoughts:'自己的一些思绪碎碎念'};
  const states={}, byId=id=>document.getElementById(id);
  const safe=v=>escapeHtml(String(v));
  const icon=i=>`<i class="fa-solid fa-${i}" aria-hidden="true"></i>`;
  const uid=()=>crypto.randomUUID();
  const changed=item=>({...item,changed:Math.max(Date.now(),(item.changed||0)+1),edit:uid()});
  const notifySync=()=>{if(typeof LibrarySync!=='undefined')LibrarySync.schedule()};
  const size=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':n>=1024?(n/1024).toFixed(1)+' KB':n+' B';
  const ext=n=>n.split('.').at(-1).toLowerCase();
  const textTypes='txt md markdown json jsonl csv tsv py r js ipynb log xml html htm css yaml yml sql toml pine mq5 mq4 cpp cs java'.split(' ');
  const imgTypes=['jpg','jpeg','png','webp','gif','bmp'];
  let db,dialog,objectUrl;
  const count=area=>states[area]?.items.filter(i=>!i.folder).length||0;
  // Seed once on creation, never undo the user's moves, deletions or renames.
  function connect(){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('tradelog_personal_library',1);
      req.onupgradeneeded=()=>{
        const nodes=req.result.createObjectStore('nodes',{keyPath:'id'});
        req.result.createObjectStore('files');
        ['富途牛牛盘前情绪因子','Hyperliquid聪明钱因子'].forEach((name,i)=>{
          nodes.add({area:'backtests',id:'starter-'+i,parent:'',name,folder:true,time:Date.now()+i});
        });
      };
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
  }
  async function transaction(mode,fn){
    const database=await db;
    return new Promise((resolve,reject)=>{
      const tx=database.transaction(['nodes','files'],mode);
      const req=fn(tx.objectStore('nodes'),tx.objectStore('files'));
      tx.oncomplete=()=>resolve(req?.result);
      tx.onerror=tx.onabort=()=>reject(tx.error);
    });
  }
  const getBlob=item=>transaction('readonly',(_,files)=>files.get(item.id));
  const node=(s,id)=>s.items.find(i=>i.id===id);
  function path(s,id){
    const parts=[];
    for(let cur=node(s,id);cur&&!parts.includes(cur);cur=node(s,cur.parent))parts.unshift(cur);
    return parts;
  }
  function status(s,str){
    s.root.querySelector('.lib-status').textContent=str;
  }
  async function refresh(area){
    const s=states[area];if(!s)return;
    try{
      const all=await transaction('readonly',nodes=>nodes.getAll());
      s.items=all.filter(i=>i.area===area&&!i.deleted);
      if(s.parent&&!node(s,s.parent))s.parent='';
      draw(s);
      if(activeStudyView===area)byId('studyCountBadge').textContent=count(area)+' 份';
    }catch{status(s,'本地存储不可用，请检查浏览器是否允许保存网站数据。')}
  }
  const unique=(name,taken)=>{
    const pos=name.lastIndexOf('.'),base=pos>0?name.slice(0,pos):name,suffix=pos>0?name.slice(pos):'';
    let result=name;
    for(let i=2;taken.has(result.toLowerCase());i++)result=`${base} (${i})${suffix}`;
    taken.add(result.toLowerCase());
    return result;
  };
  async function upload(s,input){
    const files=Array.from(input);
    if(!files.length)return;
    const parent=s.parent;
    status(s,`正在保存 ${files.length} 个文件…`);
    try{
      const taken=new Set(s.items.filter(i=>i.parent===parent).map(i=>i.name.toLowerCase()));
      await transaction('readwrite',(nodes,blobs)=>{
        files.forEach((file,i)=>{
          const id=uid(),name=unique(file.name,taken);
          nodes.add(changed({id,parent,area:s.area,folder:false,name,size:file.size,time:Date.now()+i,kind:ext(file.name),mime:file.type}));
          blobs.add(file,id);
        });
      });
      notifySync();
      status(s,`已保存 ${files.length} 个文件到本机。`);
      await refresh(s.area);
    }catch{status(s,'未能保存本批文件，请检查浏览器存储空间，再重试。')}
  }
  function draw(s){
    const term=s.root.querySelector('.lib-search').value.trim().toLowerCase();
    const here=[{id:'',name:labels[s.area]},...path(s,s.parent)];
    s.root.querySelector('.lib-crumb').innerHTML=here.map(i=>`<button data-path="${i.id}">${safe(i.name)}</button>`).join(icon('angle-right'));
    const items=s.items.filter(i=>term?i.name.toLowerCase().includes(term):i.parent===s.parent);
    const folders=items.filter(i=>i.folder).sort((a,b)=>a.time-b.time);
    const files=items.filter(i=>!i.folder).sort((a,b)=>b.time-a.time);
    const button=(act,text,ico)=>`<button data-action="${act}" aria-label="${text}" title="${text}">${icon(ico)}</button>`;
    const tools=i=>`<div class="lib-tools">
      ${!i.folder?button('download','下载','download'):''}${button('rename','重命名','pen')}${button('move','移动','folder-tree')}${button('remove','删除','trash')}</div>`;
    const location=i=>term?`<small>${safe([labels[s.area],...path(s,i.parent).map(p=>p.name)].join(' / '))}</small>`:'';
    s.root.querySelector('.lib-list').innerHTML=`
      ${term?'<p>搜索本栏所有文件夹和文件名</p>':''}
      ${folders.length?`<h4>文件夹 <span>${folders.length}</span></h4><div class="lib-folders">${folders.map(i=>{
        const kids=s.items.filter(n=>n.parent===i.id);
        return `<article data-id="${i.id}"><button class="lib-folder" data-action="open">${icon('folder')}<strong>${safe(i.name)}</strong>
          <small>${kids.filter(k=>k.folder).length} 个文件夹　·　${kids.filter(k=>!k.folder).length} 个文件</small>${location(i)}</button>${tools(i)}</article>`;
      }).join('')}</div>`:''}
      <h4>${s.chat?'聊天记录':'文件'} <span>${files.length}</span></h4>
      ${files.length?`<div class="lib-files">${files.map(i=>{
        const ico=imgTypes.includes(i.kind)?'file-image':i.kind==='pdf'?'file-pdf':s.chat?'comments':['csv','xlsx','xls','tsv'].includes(i.kind)?'file-excel':['py','js','ipynb'].includes(i.kind)?'file-code':'file-lines';
        return `<article data-id="${i.id}"><button class="lib-file" data-action="open">${icon(ico)}
          <span><strong>${safe(i.name)}</strong>${location(i)}<small>${safe(i.kind.toUpperCase().slice(0,10))}　·　${size(i.size)}　·　${new Date(i.time).toLocaleString('zh-CN',{hour12:false})}</small></span></button>${tools(i)}</article>`;
      }).join('')}</div>`:`<div class="lib-empty">${icon(term?'magnifying-glass':s.chat?'comments':'file-arrow-up')}<b>${term?'没有匹配的文件':s.chat?'在这里收藏和大模型的对话':'拖放文件到这里，或点击上传'}</b>
        ${term?'<button data-action="clear">清除搜索</button>':`<p>${s.chat?'可直接粘贴，也可以导入 TXT、Markdown、JSON、HTML、PDF 或截图。':'支持脚本、表格、报告、图片等，可一次选择多个文件。'}</p>
          <button data-action="${s.chat?'paste':'upload'}">${s.chat?'粘贴聊天记录':'选择文件'}</button>`}</div>`}`;
  }
  function show(title,html){
    dialog.innerHTML=`<header><h3>${safe(title)}</h3><button type="button" aria-label="关闭" data-close>${icon('xmark')}</button></header>${html}`;
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    dialog.showModal();
  }
  function edit(s,action,item){
    const moving=action==='move',paste=action==='paste';
    const title=({move:'移动到',rename:'重命名',mkdir:'新建文件夹',paste:'粘贴聊天记录'})[action];
    const options=moving?[{id:'',name:labels[s.area]},...s.items.filter(i=>i.folder&&!path(s,i.id).includes(item)).map(i=>({id:i.id,name:path(s,i.id).map(n=>n.name).join(' / ')}))]:[];
    const field=moving?`<label>目标文件夹<select name="parent">${options.map(o=>`<option value="${o.id}" ${o.id===item.parent?'selected':''}>${safe(o.name)}</option>`).join('')}</select></label>`:
      `<label>${paste?'对话标题':'名称'}<input name="title" required maxlength="200" value="${safe(item?.name||'')}" placeholder="${paste?'例如　开盘后如何判断假突破':'输入名称'}"></label>
      ${paste?'<label>聊天内容<textarea name="body" required rows="10" placeholder="把对话原文粘贴在这里"></textarea></label>':''}`;
    show(title,`<form>${field}<p role="alert"></p><footer><button class="lib-primary" type="submit">${moving?'确认移动':'保存'}</button></footer></form>`);
    const form=dialog.querySelector('form');
    form.querySelector('input,select').focus();
    form.onsubmit=async e=>{
      e.preventDefault();
      const fields=new FormData(form),error=form.querySelector('[role=alert]');
      const name=moving?item.name:fields.get('title').trim()+(paste?'.txt':'');
      const parent=moving?fields.get('parent'):item?.parent??s.parent;
      if(!name||name==='.txt'||(paste&&!fields.get('body').trim())){error.textContent='请填写名称和内容。';return}
      if(s.items.some(i=>i.parent===parent&&i.name.toLowerCase()===name.toLowerCase()&&i!==item)){error.textContent='这里已有同名项目，请换个名称。';return}
      try{
        if(paste){
          await upload(s,[new File([fields.get('body')],name,{type:'text/plain;charset=utf-8'})]);
          if(!s.items.some(i=>i.name===name&&i.parent===parent)){error.textContent='未能保存，请检查存储空间。';return}
        }else{
          const row=item?{...item,parent,name}:{id:uid(),area:s.area,parent,name,time:Date.now(),folder:true};
          await transaction('readwrite',nodes=>nodes.put(changed(row)));
          notifySync();
          await refresh(s.area);
        }
        dialog.close();
      }catch{error.textContent='无法保存，请检查浏览器存储空间。'}
    };
  }

  function messages(json){
    const lines=[];
    function add(role,body){
      if(Array.isArray(body))body=body.map(x=>typeof x==='string'?x:x?.text||'').join('\n');
      if(typeof body==='string'&&body.trim())lines.push({role,body:body.trim()});
    }
    function conversation(c){
      if(!c||typeof c!=='object')return;
      if(c.mapping){
        const ids=new Set(),turns=[];
        for(let id=c.current_node;id&&c.mapping[id]&&!ids.has(id);id=c.mapping[id].parent){
          ids.add(id);turns.unshift(c.mapping[id].message);
        }
        add('title',c.title);
        (turns.length?turns:Object.values(c.mapping).map(n=>n.message)).forEach(conversation);
      }else if(Array.isArray(c.messages)){
        add('title',c.title);c.messages.forEach(conversation);
      }else{
        const role=c.role||c.author?.role||c.sender;
        if(typeof role==='string')add(role,c.content?.parts||c.content||c.text||c.message);
      }
    }
    (Array.isArray(json)?json:[json]).forEach(conversation);
    return lines.some(m=>m.role!=='title')?lines:[];
  }
  function chatText(source,kind){
    if(kind==='json'||kind==='jsonl'){
      try{
        const json=kind==='json'?JSON.parse(source):source.split(/\r?\n/).filter(s=>s.trim()).map(s=>JSON.parse(s));
        const chat=messages(json);if(chat.length)return chat;
      }catch{}
    }
    if(['html','htm'].includes(kind)){
      // A detached template keeps imported markup and scripts inert.
      const template=document.createElement('template');
      template.innerHTML=source;
      template.content.querySelectorAll('style,script,noscript,svg,iframe,object,embed').forEach(n=>n.remove());
      template.content.querySelectorAll('p,div,br,li,h1,h2,h3,section,tr').forEach(n=>n.after('\n'));
      const plain=template.content.textContent.trim().replace(/\n{3,}/g,'\n\n');
      if(plain)source=plain;
    }
    const pattern=/^(?:#{1,5}\s*)?(?:\*\*)?(我|用户|你|人类|助手|回答|模型|User|Human|Assistant|ChatGPT|GPT|Claude|Gemini|DeepSeek|AI)(?:\*\*)?[ \t]*[：:][ \t]*(?:\*\*)?/gmi;
    const hits=Array.from(source.matchAll(pattern));
    if(hits.length<2)return [{role:'',body:source}];
    const lines=hits.map((m,i)=>({role:m[1],body:source.slice(m.index+m[0].length,hits[i+1]?.index??source.length).trim()}));
    const intro=source.slice(0,hits[0].index).trim();
    if(intro)lines.unshift({role:'title',body:intro});
    return lines;
  }
  function download(item,blob){
    const a=document.createElement('a');
    const url=URL.createObjectURL(new Blob([blob],{type:'application/octet-stream'}));
    a.href=url;a.download=item.name;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  async function preview(s,item,blob){
    if(item.kind==='pdf'&&typeof Bookshelf!=='undefined'){
      Bookshelf.openLocal(item,blob);return;
    }
    show(item.name,`<div class="lib-preview"></div><footer><button class="lib-primary" data-save>下载原文件</button></footer>`);
    const box=dialog.querySelector('.lib-preview');
    dialog.querySelector('[data-save]').onclick=()=>download(item,blob);
    if(imgTypes.includes(item.kind)){
      const img=new Image();
      objectUrl=URL.createObjectURL(blob);
      img.src=objectUrl;img.alt=item.name;box.append(img);
    }else if(textTypes.includes(item.kind)){
      const max=5*1024*1024;
      const content=await blob.slice(0,max).text();
      if(!dialog.open||!box.isConnected)return;
      if(s.chat){
        const lines=chatText(content,item.kind);
        const list=document.createElement('div');
        const filter=document.createElement('input');
        filter.type='search';filter.placeholder='在这份记录中查找';filter.setAttribute('aria-label',filter.placeholder);
        box.append(filter,list);
        const render=()=>{
          const term=filter.value.toLowerCase().trim();
          const filtered=lines.filter(m=>!term||m.body.toLowerCase().includes(term)||m.role.toLowerCase().includes(term));
          list.replaceChildren();
          if(!filtered.length)list.textContent='没有匹配的内容';
          for(const {role,body} of filtered){
            const turn=document.createElement('section');
            turn.className='lib-turn';
            if(role&&role!=='title'){
              const human=/^(我|用户|你|人类|user|human)$/i.test(role);
              const label=document.createElement('b');
              if(human)turn.classList.add('lib-human');
              label.textContent=human?'我':role==='assistant'?'助手':role;
              turn.append(label);
            }
            const text=document.createElement('div');
            text.textContent=body;turn.append(text);list.append(turn);
          }
        };
        filter.oninput=render;render();
      }else{
        const pre=document.createElement('pre');
        pre.textContent=content;box.append(pre);
      }
      if(blob.size>max)box.insertAdjacentHTML('afterbegin','<p>大文件仅预览前 5 MB，请下载查看完整内容。</p>');
    }else box.textContent='该格式暂不支持网页预览，可下载后在本机打开。';
  }
  async function action(s,b){
    const cmd=b.dataset.action;
    const item=node(s,b.closest('[data-id]')?.dataset.id);
    status(s,'');
    if(b.hasAttribute('data-path')||cmd==='clear'||(cmd==='open'&&item?.folder)){
      if(cmd!=='clear')s.parent=b.dataset.path??item.id;
      s.root.querySelector('.lib-search').value='';draw(s);return;
    }
    if(cmd==='upload'){s.root.querySelector('input[type=file]').click();return}
    if(['mkdir','move','paste','rename'].includes(cmd)){edit(s,cmd,item);return}
    if(!item)return;
    if(cmd==='remove'){
      if(item.folder&&s.items.some(i=>i.parent===item.id)){status(s,'请先移走或删除文件夹里的项目，再删除空文件夹。');return}
      if(!confirm(`确认从资料库删除「${item.name}」？开启同步后，其他设备也会删除此项。`))return;
      await transaction('readwrite',(nodes,files)=>{
        nodes.put(changed({id:item.id,area:item.area,folder:item.folder,name:'',parent:'',time:item.time,changed:item.changed,deleted:true}));
        files.delete(item.id);
      });
      notifySync();
      await refresh(s.area);return;
    }
    const blob=await getBlob(item);
    if(!blob){status(s,'该文件已被移除，请刷新列表。');return}
    if(cmd==='download')download(item,blob);
    if(cmd==='open')await preview(s,item,blob);
  }
  function init(){
    db=connect();
    dialog=document.createElement('dialog');dialog.className='lib-dialog';
    document.body.append(dialog);
    dialog.onclose=()=>{
      if(objectUrl)URL.revokeObjectURL(objectUrl);
      objectUrl=null;
      dialog.replaceChildren();
    };
    for(const area of Object.keys(labels)){
      const root=byId('view-study-'+area),chat=area==='thoughts';
      const s=states[area]={area,root,chat,parent:'',items:[]};
      root.innerHTML=`<div class="lib-toolbar">
        <input type="search" class="lib-search" aria-label="搜索所有文件名" placeholder="搜索本栏文件名和文件夹">
        <div><button data-action="mkdir">${icon('folder-plus')} 新建文件夹</button>
        ${chat?`<button data-action="paste">${icon('paste')} 粘贴对话</button>`:''}
        <button class="lib-primary" data-action="upload">${icon('upload')} ${chat?'上传记录':'上传文件'}</button></div>
        <input type="file" multiple hidden>
      </div>
      <div class="lib-sync"><span data-library-state role="status">正在检查同步设置…</span>
        <button type="button" data-library-now>立即同步</button></div>
      <div class="lib-crumb"></div>
      <p class="lib-status" role="status"></p>
      <div class="lib-list"></div>
      <p class="bk-note">${icon('lock')} 个人书架、回测与对话共用 GitHub 同步配置。文件与目录加密后上传，不包含在日志 JSON 备份中。</p>`;
      root.querySelector('.lib-search').oninput=()=>draw(s);
      root.querySelector('input[type=file]').onchange=e=>{
        upload(s,e.target.files);e.target.value='';
      };
      root.onclick=e=>{
        const b=e.target.closest('button');
        if(b&&!b.hasAttribute('data-library-now'))action(s,b).catch(()=>status(s,'操作失败，请刷新后再试。'));
      };
      root.ondragover=e=>{e.preventDefault();root.classList.add('lib-drag')};
      root.ondragleave=e=>{if(!root.contains(e.relatedTarget))root.classList.remove('lib-drag')};
      root.ondrop=e=>{
        e.preventDefault();e.stopPropagation();root.classList.remove('lib-drag');
        if(Array.from(e.dataTransfer.items).some(i=>i.webkitGetAsEntry?.()?.isDirectory)){
          status(s,'请先打开文件夹，再选择里面的文件批量上传。');return;
        }
        upload(s,e.dataTransfer.files);
      };
      refresh(area);
    }
    if(typeof LibrarySync!=='undefined')LibrarySync.init({transaction,refresh});
  }
  return {init,count,refresh};

})();
