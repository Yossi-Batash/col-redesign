import { jsonResponse, errorResponse } from '../_lib/fetch-col.js';

export async function onRequestPost({request}) {
  try {
    const body=await request.json();
    const items=Array.isArray(body?.items)?body.items:[];
    if(!items.length||items.length>27)return errorResponse('Invalid story media batch.',400);
    const results=await mapLimit(items,4,async item=>{
      const id=String(item?.id||'');
      const number=Number(item?.number);
      const url=String(item?.video||'');
      const verified=await verifyVideoFile(url,id);
      return {id,number,...verified};
    });
    return jsonResponse({results,count:results.length,verifiedCount:results.filter(item=>item.ok).length});
  } catch(error) {
    console.error('COL story HEAD batch failed:',error);
    return errorResponse('לא הצלחנו לאמת את קובצי הווידאו כרגע.');
  }
}

async function mapLimit(items,limit,mapper){
  const results=new Array(items.length);
  let cursor=0;
  await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
    while(cursor<items.length){
      const index=cursor++;
      results[index]=await mapper(items[index],index);
    }
  }));
  return results;
}

async function verifyVideoFile(url,articleId){
  let current='';
  try{
    const parsed=new URL(url);
    if(parsed.protocol!=='https:'||parsed.hostname!=='media.col.org.il'||!parsed.pathname.startsWith('/files/')){
      return {ok:false,status:0,contentType:'',error:'URL is outside the approved COL media host',finalUrl:url};
    }
    current=parsed.href;
    const headers={
      'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
      'Referer':'https://col.org.il/news/'+encodeURIComponent(articleId),
      'Origin':'https://col.org.il',
      'Accept':'video/mp4,video/webm,video/*,*/*;q=0.9',
      'Range':'bytes=0-1',
    };
    for(let attempt=0;attempt<6;attempt++){
      const response=await fetch(current,{method:'GET',redirect:'manual',headers});
      if([301,302,303,307,308].includes(response.status)){
        const location=response.headers.get('location');
        try{await response.body?.cancel();}catch{}
        if(!location)return {ok:false,status:response.status,contentType:'',error:'Redirect without Location',finalUrl:current};
        const next=new URL(location,current);
        if(next.protocol!=='https:'||next.hostname!=='media.col.org.il')return {ok:false,status:response.status,contentType:'',error:'Redirect left approved media host',finalUrl:next.href};
        current=next.href;
        continue;
      }
      const contentType=String(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
      const isMp4=/\.mp4$/i.test(new URL(current).pathname);
      const ok=(response.status===200||response.status===206)&&
        (contentType.startsWith('video/')||(isMp4&&contentType==='application/octet-stream'));
      try{await response.body?.cancel();}catch{}
      return {ok,status:response.status,contentType,finalUrl:current,error:ok?'':'GET '+response.status+' '+contentType};
    }
    return {ok:false,status:0,contentType:'',error:'Too many redirects',finalUrl:current};
  }catch(error){
    return {ok:false,status:0,contentType:'',error:String(error?.message||error),finalUrl:current||url};
  }
}
