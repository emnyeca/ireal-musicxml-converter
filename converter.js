import {Song, Converter} from './ireal.mjs';
import {zipSync, strToU8} from './fflate.mjs';

const form=document.querySelector('form'), status=document.querySelector('output');
const list=document.querySelector('#list'), file=document.querySelector('#file');
const link=document.querySelector('#link'), result=document.querySelector('#result');
for(const [id,label] of Object.entries({jazz1460:'Jazz 1460',brazilian220:'Brazilian 220',latin50:'Latin 50',blues50:'Blues 50',pop400:'Pop 400',country50:'Country 50'})) list.add(new Option(label,id));
file.onchange=()=>{list.value='';link.value='';};
link.oninput=()=>{list.value='';file.value='';};
list.onchange=()=>{file.value='';link.value='';};
const safe=name=>String(name||'Chart').replace(/[^\p{L}\p{N} _-]/gu,'_').slice(0,100);
form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('button');button.disabled=true;
  if(result.href)URL.revokeObjectURL(result.href);
  result.removeAttribute('href');result.textContent='';result.hidden=true;
  try{
    status.textContent='読み込み中 / Loading…';
    let input=link.value;
    if(list.value){
      const response=await fetch('https://blog.karimratib.me/demos/chirp/data/'+list.value+'.txt',{credentials:'omit',signal:AbortSignal.timeout(30000)});
      if(!response.ok)throw Error('Playlist download failed: '+response.status);
      input=await response.text();
    }else if(file.files[0])input=await file.files[0].text();
    const uri=input.match(/ireal(?:book|b):\/\/[^\s"<>]+/i);
    if(!uri)throw Error('iReal Pro のリンクが見つかりません / No iReal Pro link found');
    // Preserve numbered tunes as separate files. Playlist merges similar titles.
    const address=new URL(uri[0]);
    const records=decodeURIComponent(uri[0].slice(uri[0].indexOf('//')+2)).split('===');
    const name=records.length>1?records.pop():'';
    const songs=records.map(record=>new Song(record,address.protocol==='irealbook:'));
    if(!songs.length)throw Error('曲が見つかりません / No charts found');
    const entries={};let last=0;
    for(const [i,song] of songs.entries()){
      if(i===0 || performance.now()-last>60){
        status.textContent='変換中 / Converting '+(i+1)+' / '+songs.length;
        await new Promise(resolve=>setTimeout(resolve,0));last=performance.now();
      }
      const prefix=songs.length===1?'':String(i+1).padStart(4,'0')+' ';
      entries[prefix+safe(song.title)+'.musicxml']=strToU8(Converter.convert(song));
    }
    const single=songs.length===1;
    const bytes=single?Object.values(entries)[0]:zipSync(entries,{level:0});
    result.download=single?Object.keys(entries)[0]:safe(name||'Playlist')+'.zip';
    result.href=URL.createObjectURL(new Blob([bytes],{type:single?'application/xml':'application/zip'}));
    result.textContent='ダウンロード / Download '+result.download;result.hidden=false;
    status.textContent=songs.length+' 曲を変換しました / Charts converted: '+songs.length;
  }catch(error){status.textContent=error.message;}finally{button.disabled=false;}
};
