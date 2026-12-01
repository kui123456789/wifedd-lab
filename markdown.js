function node(tag, text, className) {
  const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;
}

export function safeWebUrl(value, {image=false}={}) {
  try {
    const url=new URL(String(value).trim(),window.location.href);
    if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return null;
    if(image&&url.protocol!=='https:'&&url.origin!==window.location.origin)return null;
    return url.href;
  } catch { return null; }
}

function inline(parent,text) {
  const pattern=/(!?)\[([^\]\n]+)\]\(([^\)\s]+)\)|`([^`\n]+)`|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/g;
  let end=0;
  for(const match of String(text).matchAll(pattern)) {
    if(match.index>end)parent.append(document.createTextNode(text.slice(end,match.index)));
    if(match[2]!==undefined){
      const isImage=match[1]==='!',url=safeWebUrl(match[3],{image:isImage});
      if(!url)parent.append(document.createTextNode(match[0]));
      else if(isImage){const img=node('img');img.src=url;img.alt=match[2];img.loading='lazy';img.referrerPolicy='no-referrer';img.className='markdown-image';parent.append(img);}
      else {const link=node('a',match[2]);link.href=url;link.target='_blank';link.rel='noopener noreferrer';parent.append(link);}
    } else if(match[4]!==undefined)parent.append(node('code',match[4]));
    else if(match[5]!==undefined)parent.append(node('strong',match[5]));
    else if(match[6]!==undefined)parent.append(node('em',match[6]));
    end=match.index+match[0].length;
  }
  if(end<text.length)parent.append(document.createTextNode(text.slice(end)));
}
const isFence=line=>/^\s*```/.test(line);
const isHeading=line=>/^#{1,5}\s+/.test(line);
const isRule=line=>/^\s*(?:---+|\*\*\*+)\s*$/.test(line);
const isList=line=>/^\s*(?:[-*+]\s+|\d+\.\s+)/.test(line);
const isQuote=line=>/^\s*>\s?/.test(line);
const isBlock=line=>isFence(line)||isHeading(line)||isRule(line)||isList(line)||isQuote(line);

/** A deliberately limited Markdown renderer. Raw HTML is always text. */
export function renderMarkdown(target,markdown) {
  target.replaceChildren();
  const lines=String(markdown||'').replace(/\r\n?/g,'\n').split('\n');let i=0;
  while(i<lines.length){
    const line=lines[i];if(!line.trim()){i++;continue;}
    if(isFence(line)){
      const lang=line.trim().slice(3).trim().slice(0,40),content=[];i++;
      while(i<lines.length&&!isFence(lines[i]))content.push(lines[i++]);if(i<lines.length)i++;
      const box=node('div',undefined,'code-block'),toolbar=node('div',undefined,'code-toolbar'),label=node('span',lang||'代码'),copy=node('button','复制代码','code-copy');copy.type='button';
      const pre=node('pre'),code=node('code',content.join('\n'));pre.append(code);toolbar.append(label,copy);box.append(toolbar,pre);target.append(box);
      copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(content.join('\n'));copy.textContent='已复制';setTimeout(()=>{copy.textContent='复制代码';},1600);}catch{copy.textContent='请选中代码复制';}});continue;
    }
    if(isHeading(line)){
      const match=line.match(/^(#{1,5})\s+(.+)$/),h=node('h'+Math.min(6,match[1].length+1));inline(h,match[2]);target.append(h);i++;continue;
    }
    if(isRule(line)){target.append(node('hr'));i++;continue;}
    if(isQuote(line)){
      const block=node('blockquote');while(i<lines.length&&isQuote(lines[i])){const p=node('p');inline(p,lines[i++].replace(/^\s*>\s?/,''));block.append(p);}target.append(block);continue;
    }
    if(isList(line)){
      const ordered=/^\s*\d+\.\s+/.test(line),list=node(ordered?'ol':'ul');
      if(ordered){const start=Number(line.match(/^\s*(\d+)\./)[1]);if(Number.isSafeInteger(start)&&start>0)list.start=start;}
      while(i<lines.length&&isList(lines[i])&&(/^\s*\d+\.\s+/.test(lines[i])===ordered)){
        const li=node('li');inline(li,lines[i++].replace(/^\s*(?:[-*+]\s+|\d+\.\s+)/,''));list.append(li);
      }target.append(list);continue;
    }
    const paragraph=[line.trim()];i++;while(i<lines.length&&lines[i].trim()&&!isBlock(lines[i]))paragraph.push(lines[i++].trim());
    const p=node('p');inline(p,paragraph.join(' '));target.append(p);
  }
  if(!target.childNodes.length)target.append(node('p','还没有正文。','markdown-empty'));
}
