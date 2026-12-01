import {renderMarkdown,safeWebUrl} from './markdown.js';

const config=globalThis.WIFEDD_CONFIG||{apiBase:'',adminUrl:'/admin/'};
const q=id=>document.getElementById(id);
const view=q('library-view'),article=q('article-view'),hero=q('hero'),filters=q('filters'),search=q('search'),banner=q('status-banner');
const state={items:[],category:'全部',query:'',offline:false,loading:true,error:false,refreshError:false,renderVersion:0,loadVersion:0,lastLoadedAt:0};
q('admin-link').href=config.adminUrl;

function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
const NS='http://www.w3.org/2000/svg';
const icons={file:['M5 3h10l4 4v14H5z','M15 3v5h4','M8 12h8M8 16h8'],bookmark:['M6 3h12v18l-6-5-6 5z'],next:['m9 6 6 6-6 6'],external:['M13 5h6v6M19 5l-9 9','M19 14v5H5V5h5'],arrow:['M4 12h15m-6-6 6 6-6 6']};
function svg(name){const node=document.createElementNS(NS,'svg');node.setAttribute('viewBox','0 0 24 24');node.setAttribute('aria-hidden','true');for(const d of icons[name]||[]){const p=document.createElementNS(NS,'path');p.setAttribute('d',d);node.append(p);}return node;}
function normalize(item){return item&&typeof item.id==='string'&&['tutorial','website'].includes(item.type)&&typeof item.title==='string'&&typeof item.category==='string'&&Array.isArray(item.tags);}
function sortItems(items){return [...items].sort((a,b)=>Number(Boolean(b.pinned))-Number(Boolean(a.pinned))||String(b.updatedAt).localeCompare(String(a.updatedAt))||String(a.id).localeCompare(String(b.id)));}
function route(){let hash=location.hash.slice(1);if(hash.startsWith('tutorial/'))return {name:'article',id:hash.slice(9)};return {name:['home','tutorials','sites'].includes(hash)?hash:'home'};}
function dateLabel(value){try{return new Intl.DateTimeFormat('zh-CN',{month:'short',day:'numeric',timeZone:'Asia/Shanghai'}).format(new Date(value));}catch{return '';}}
function yearDate(value){try{return new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'long',day:'numeric',timeZone:'Asia/Shanghai'}).format(new Date(value));}catch{return '';}}
function filtered(){const term=state.query.toLocaleLowerCase().trim();return sortItems(state.items.filter(item=>(state.category==='全部'||item.category===state.category)&&(!term||[item.title,item.summary||'',item.category,...item.tags,item.url||''].join(' ').toLocaleLowerCase().includes(term))));}
function categoryNames(){const names=[...new Set(state.items.map(i=>i.category))];return names.sort((a,b)=>a.localeCompare(b,'zh-CN'));}
function isFiltering(){return state.category!=='全部'||Boolean(state.query.trim());}
function setCategory(category){state.category=category;if(route().name==='article')location.hash='home';else render();}
function selectCategoryButtons(){
  const names=categoryNames();if(!names.includes(state.category)&&state.category!=='全部')state.category='全部';
  const desktop=q('rail-categories'),mobile=q('mobile-categories');desktop.replaceChildren();mobile.replaceChildren();
  ['全部',...names].forEach((category,index)=>{
    const count=category==='全部'?state.items.length:state.items.filter(i=>i.category===category).length;
    const button=el('button',category===state.category?'active':'');button.type='button';button.setAttribute('aria-pressed',String(category===state.category));
    button.append(el('span','category-dot c'+(index%5)));button.append(el('span','',category));button.append(el('b','',String(count)));button.addEventListener('click',()=>setCategory(category));desktop.append(button);
    const chip=el('button',category===state.category?'active':'',category);chip.type='button';chip.setAttribute('aria-pressed',String(category===state.category));chip.addEventListener('click',()=>setCategory(category));mobile.append(chip);
  });
  q('rail-all').textContent=state.items.length;q('rail-tutorials').textContent=state.items.filter(i=>i.type==='tutorial').length;q('rail-sites').textContent=state.items.filter(i=>i.type==='website').length;
}
function updateNavigation(name){for(const link of document.querySelectorAll('[data-nav]')){const selected=link.dataset.nav===(name==='article'?'tutorials':name);link.classList.toggle('active',selected);if(selected)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');}}
function metadata(item,{date=false}={}){const row=el('div','entry-meta');row.append(el('span','meta-category',item.category));for(const tag of item.tags.slice(0,4))row.append(el('span','tag',tag));if(date)row.append(el('span','',yearDate(item.updatedAt)));return row;}
function tutorialCard(item){
  const a=el('a','tutorial-card');a.href='#tutorial/'+encodeURIComponent(item.id);
  const mark=el('span','file-mark');mark.append(svg('file'));
  const body=el('div','tutorial-text'),heading=el('div','tutorial-title');heading.append(el('h3','',item.title));if(item.pinned)heading.append(el('span','pin','置顶'));body.append(heading);
  if(item.summary)body.append(el('p','',item.summary));body.append(metadata(item));
  const side=el('span','tutorial-side'),time=el('time','',dateLabel(item.updatedAt));time.dateTime=item.updatedAt||'';side.append(time,svg('next'));a.append(mark,body,side);return a;
}
function websiteCard(item,index){
  const url=safeWebUrl(item.url);if(!url)return null;
  const a=el('a','website-card');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',item.title+'，在新标签页打开');
  const top=el('div','website-top'),iconText=Array.from(item.title.trim())[0]?.toUpperCase()||'站',icon=el('span','site-icon color'+(index%5),iconText),title=el('div','site-heading');
  title.append(el('h3','',item.title),el('span','site-domain',new URL(url).hostname.replace(/^www\./,'')));
  const outward=svg('external');outward.classList.add('external-mark');top.append(icon,title,outward);a.append(top,el('p','',item.summary||'打开网站，查看详细内容。'));
  const foot=el('div','site-bottom');foot.append(el('span','meta-category',item.category));if(item.pinned)foot.append(el('span','pin','精选'));else if(item.tags[0])foot.append(el('span','',item.tags[0]));a.append(foot);return a;
}
function empty(message='还没有收录内容',detail='可以在管理后台添加教程或网址。',button=false){const n=el('div','empty-state');n.append(el('strong','',message),el('p','',detail));if(button){const b=el('button','','清除筛选');b.type='button';b.addEventListener('click',clearFilters);n.append(b);}return n;}
function section(kind,items,limit){
  const block=el('section','section-block'),head=el('div','section-head'),title=el('div','section-title'),isTutorial=kind==='tutorial';title.append(svg(isTutorial?'file':'bookmark'),el('h2','',isTutorial?'教程笔记':'网址收藏'),el('span','count-tag',String(items.length)));head.append(title);
  if(items.length>limit){const more=el('a','section-more',isTutorial?'查看全部教程 →':'查看全部网址 →');more.href=isTutorial?'#tutorials':'#sites';head.append(more);}block.append(head);
  if(items.length===0){block.append(empty(isFiltering()?'没有匹配的资料':'还没有收录'+(isTutorial?'教程':'网址'),isFiltering()?'试试其他关键词或分类。':'登录管理后台后即可新增。',isFiltering()));return block;}
  const list=el('div',isTutorial?'tutorial-list':'website-grid');items.slice(0,limit).forEach((item,i)=>{const card=isTutorial?tutorialCard(item):websiteCard(item,i);if(card)list.append(card);});if(!list.childNodes.length)list.append(empty('没有可显示的网址','请检查网址格式。'));block.append(list);return block;
}
function clearFilters(){state.query='';state.category='全部';search.value='';render();}
function updateBanner(){banner.replaceChildren();let message='';if(state.offline)message='本地预览：在线资料未连接，当前显示初始资料副本。';else if(state.refreshError)message='暂时无法刷新，正在显示本次浏览已加载的公开资料。';else if(state.error)message='云端资料暂时加载失败，请稍后重试。';if(message){banner.hidden=false;banner.append(el('span','',message));const retry=el('button','','重试');retry.type='button';retry.addEventListener('click',()=>loadLibrary());banner.append(retry);}else banner.hidden=true;}
async function requestJson(url,timeout=12000){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);try{const response=await fetch(url,{signal:controller.signal,cache:'no-store',credentials:'omit'});if(!response.ok)throw Error('HTTP '+response.status);return await response.json();}finally{clearTimeout(timer);}}
async function renderArticle(id,version){
  article.replaceChildren();const shell=el('div','article-shell');shell.append(el('div','loading-card','正在加载教程正文…'));article.append(shell);
  let item=state.items.find(i=>i.id===id&&i.type==='tutorial');
  try{if(!state.offline){const data=await requestJson(config.apiBase+'/api/tutorials/'+encodeURIComponent(id));item=data.item;}}
  catch{if(!item||typeof item.body!=='string'){if(version!==state.renderVersion)return;shell.replaceChildren(empty('这篇教程暂时无法打开','返回教程列表，或稍后重试。'));const back=el('a','section-more','返回教程列表');back.href='#tutorials';shell.append(back);return;}}
  if(version!==state.renderVersion)return;
  if(!normalize(item)||typeof item.body!=='string'||item.type!=='tutorial'){shell.replaceChildren(empty('没有找到这篇教程','它可能还没有公开，或已被移到回收站。'));const back=el('a','section-more','返回教程列表');back.href='#tutorials';shell.append(back);return;}
  document.title=item.title+' · WIFEDD 折腾档案';shell.replaceChildren();
  const bread=el('div','article-breadcrumb'),back=el('a','','全部教程');back.href='#tutorials';bread.append(back,el('span','','/'),el('span','',item.category));
  const heading=el('h1','',item.title),lede=el('p','article-lede',item.summary||'');shell.append(bread,heading);if(item.summary)shell.append(lede);
  const meta=el('div','article-meta'),copy=el('button','copy-link','复制文章链接');copy.type='button';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(config.publicUrl+'#tutorial/'+encodeURIComponent(item.id));copy.textContent='已复制';setTimeout(()=>{copy.textContent='复制文章链接';},1600);}catch{copy.textContent='请复制浏览器地址';}});meta.append(metadata(item,{date:true}),copy);shell.append(meta);
  const body=el('div','markdown-body');renderMarkdown(body,item.body);shell.append(body);const bottom=el('div','article-bottom'),again=el('a','','← 返回教程列表');again.href='#tutorials';bottom.append(again);shell.append(bottom);
}
function render(){
  const current=route(),version=++state.renderVersion;updateNavigation(current.name);updateBanner();selectCategoryButtons();
  const isArticle=current.name==='article';hero.hidden=isArticle;filters.hidden=isArticle;view.hidden=isArticle;article.hidden=!isArticle;
  if(isArticle){renderArticle(current.id,version);window.scrollTo(0,0);return;}
  document.title='WIFEDD · 折腾档案';article.replaceChildren();view.replaceChildren();
  if(state.loading){view.append(el('div','loading-card','正在加载教程与网址…'));view.setAttribute('aria-busy','true');return;}
  view.setAttribute('aria-busy','false');
  const all=filtered(),tutorials=all.filter(i=>i.type==='tutorial'),sites=all.filter(i=>i.type==='website');
  const shown=current.name==='tutorials'?tutorials:current.name==='sites'?sites:all;
  q('results-meta').textContent=(isFiltering()?'筛选结果：':'已收录 ') + shown.length+' 条资料'+(current.name==='home'?'（'+tutorials.length+' 篇教程 / '+sites.length+' 个网址）':'');q('clear-filters').hidden=!isFiltering();
  if(current.name==='tutorials')view.append(section('tutorial',tutorials,Number.MAX_SAFE_INTEGER));
  else if(current.name==='sites')view.append(section('website',sites,Number.MAX_SAFE_INTEGER));
  else{view.append(section('tutorial',tutorials,isFiltering()?Number.MAX_SAFE_INTEGER:3),section('website',sites,isFiltering()?Number.MAX_SAFE_INTEGER:6));}
}
async function loadLibrary({quiet=false}={}){
  const seq=++state.loadVersion;q('refresh-library').disabled=true;
  if(!quiet||!state.lastLoadedAt){state.loading=true;state.error=false;state.refreshError=false;render();}
  try{
    const data=await requestJson(config.apiBase+'/api/library');if(!Array.isArray(data.items))throw Error('Invalid data');
    if(seq!==state.loadVersion)return;state.items=data.items.filter(normalize);state.offline=false;state.error=false;state.refreshError=false;state.lastLoadedAt=Date.now();
  }catch{
    if(seq!==state.loadVersion)return;
    if(state.lastLoadedAt&&!state.offline){state.refreshError=true;}
    else if(config.allowStarterFallback){try{const starter=await requestJson('./data/starter.json');if(seq!==state.loadVersion)return;state.items=starter.items.filter(normalize);state.offline=true;}catch{if(seq!==state.loadVersion)return;state.items=[];state.error=true;}}
    else{state.items=[];state.error=true;state.offline=false;}
  }
  if(seq!==state.loadVersion)return;state.loading=false;q('refresh-library').disabled=false;render();
}
search.addEventListener('input',()=>{state.query=search.value;render();});q('clear-filters').addEventListener('click',clearFilters);q('refresh-library').addEventListener('click',()=>loadLibrary({quiet:true}));
for(const link of document.querySelectorAll('[data-nav]'))link.addEventListener('click',()=>{state.category='全部';state.query='';search.value='';if(route().name===link.dataset.nav)render();});
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);if(route().name!=='article'&&!state.loading)loadLibrary({quiet:true});});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&route().name!=='article'&&Date.now()-state.lastLoadedAt>10000&&!state.loading)loadLibrary({quiet:true});});
window.addEventListener('keydown',event=>{if(event.key==='/'&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)){event.preventDefault();if(hero.hidden){location.hash='home';setTimeout(()=>search.focus(),60);}else search.focus();}});
loadLibrary();
