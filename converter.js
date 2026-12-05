import {Song, Converter} from './ireal.js';
import {zipSync, strToU8} from './fflate.js';

const form=document.querySelector('form'), status=document.querySelector('output');
const list=document.querySelector('#list'), file=document.querySelector('#file');
const link=document.querySelector('#link'), result=document.querySelector('#result');
for(const [id,label] of Object.entries({jazz1460:'Jazz 1460',brazilian220:'Brazilian 220',latin50:'Latin 50',blues50:'Blues 50',pop400:'Pop 400',country50:'Country 50'})) list.add(new Option(label,id));
file.onchange=()=>{list.value='';link.value='';};
link.oninput=()=>{list.value='';file.value='';};
list.onchange=()=>{file.value='';link.value='';};
const safe=name=>String(name||'Chart').replace(/[^\p{L}\p{N} _-]/gu,'_').slice(0,100);
const maxInputBytes = 4 * 1024 * 1024;
const maxSongs = 2048;
const maxOutputBytes = 128 * 1024 * 1024;
const inputError = '入力は4 MiBまでです / Input exceeds 4 MiB';

async function readPlaylist(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let received = 0;
  try {
    if (Number(response.headers.get('Content-Length')) > maxInputBytes) throw Error(inputError);
    while (true) {
      const {done, value} = await reader.read();
      if (done) return text + decoder.decode();
      received += value.byteLength;
      if (received > maxInputBytes) throw Error(inputError);
      text += decoder.decode(value, {stream: true});
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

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
      input=await readPlaylist(response);
    }else if(file.files[0]){
      if(file.files[0].size > maxInputBytes) throw Error(inputError);
      input=await file.files[0].text();
    }else if(input.length > maxInputBytes || new Blob([input]).size > maxInputBytes){
      throw Error(inputError);
    }
    const uri=input.match(/ireal(?:book|b):\/\/[^\s"<>]+/i);
    if(!uri)throw Error('iReal Pro のリンクが見つかりません / No iReal Pro link found');
    // Preserve numbered tunes as separate files. Playlist merges similar titles.
    const address=new URL(uri[0]);
    const records=decodeURIComponent(uri[0].slice(uri[0].indexOf('//')+2)).split('===', maxSongs + 2);
    const name=records.length>1?records.pop():'';
    if(records.length > maxSongs) throw Error('曲数は2048までです / Maximum 2048 charts');
    let outputBytes = 0;
    if(!records.length)throw Error('曲が見つかりません / No charts found');
    const entries={};let last=0;
    for(const [i,record] of records.entries()){
      if(record.length > 65536) throw Error('1曲のデータが大きすぎます / Chart too large');
      const song = new Song(record,address.protocol==='irealbook:');
      if(i===0 || performance.now()-last>60){
        status.textContent='変換中 / Converting '+(i+1)+' / '+records.length;
        await new Promise(resolve=>setTimeout(resolve,0));last=performance.now();
      }
      const prefix=records.length===1?'':String(i+1).padStart(4,'0')+' ';
      const xml = strToU8(Converter.convert(song));
      outputBytes += xml.byteLength;
      if(outputBytes > maxOutputBytes) throw Error('出力は128 MiBまでです / Output exceeds 128 MiB');
      entries[prefix+safe(song.title)+'.musicxml']=xml;
    }
    const single=records.length===1;
    const bytes=single?Object.values(entries)[0]:zipSync(entries,{level:0});
    result.download=single?Object.keys(entries)[0]:safe(name||'Playlist')+'.zip';
    result.href=URL.createObjectURL(new Blob([bytes],{type:single?'application/xml':'application/zip'}));
    result.textContent='ダウンロード / Download '+result.download;result.hidden=false;
    status.textContent=records.length+' 曲を変換しました / Charts converted: '+records.length;
  }catch(error){status.textContent=error.message;}finally{button.disabled=false;}
};
