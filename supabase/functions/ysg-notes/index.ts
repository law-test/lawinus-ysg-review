const mode:string='notes';

const project=Deno.env.get('SUPABASE_URL')!;
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const serviceHeaders={apikey:service,Authorization:'Bearer '+service};
const origins=new Set(['https://ysg.lawinus.org']);
const legacy='ysg-20261121';
const current='ysg-ver20-20261129';
const reusedPages:Record<string,number>={"s-new-ef661c156b34":10,"s-267cf9721b25ea52":17,"s-72f56bb315708992":20,"s-e1102adef67407e3":50,"s-87e0278cecf07be4":447,"s-e02ef6dd478978e3":35,"s-927706c29d58a507":34,"s-03ef38072079054b":32,"s-76bdc32f69d080e8":42,"s-629a9c607c16a3e8":23,"s-efe5eba47506b8a8":25,"s-8b83a9222f453a59":50,"s-7d7523205e099284":52,"s-f8e5e5a6b7c98d80":359,"s-486f214076c1e2e3":8,"s-27865036fdb2224c":36,"s-case-00cd1faa1bac":40,"s-d29e9aa9065a775d":26,"s-be204835915474b8":50,"s-1fd53aae6deb8088":242,"s-f9f6f15f5d173ff5":10,"s-d797f503e1f60dc0":6,"s-new-c38b2469c0c9":19,"s-81ffdb0b62395a65":774,"s-6f57445115d95429":49,"s-new-caaa3e243312":6,"s-3592190f25cc7c3d":28,"s-2c67a208cb6f890e":22,"s-e40bb435bf6f1471":884,"s-9879ed03e9be6218":26,"s-cff7833ee4f2be30":79,"s-b1549166e562deb3":35,"s-71a81c24c20e9d1f":46,"s-b1dfb67e561ef15f":40,"s-659c7091ffd25d01":32,"s-a8659198f573e998":52,"s-d69f9c5366e9d277":52,"s-d720c64e7b87e9a2":657,"s-114cbe40626cf301":23,"s-new-3fd07375bfe7":67,"s-6331fb0184cf600f":26,"s-0a007505dd7e983b":26,"s-2829fba91cd5824e":31,"s-5ed65dea9df2e21d":36,"s-f31b6b5fb35bbc4b":849,"s-5ebe060a54acd816":28,"s-2c5dddcc9509b36c":5,"s-cff3fff232821ed4":51,"s-83e2d33291e3c7e3":42,"s-75164cb5d2ec8468":6,"s-fff1c077e490cde2":30,"s-daafc339d5da944d":38,"s-bfafbe9502dd7500":31,"s-16eb263a0d0c42c9":26,"s-cfe15f6768e85665":28,"s-81aadb065d87d9d5":46,"s-ab12b4a273cde286":23,"s-bff38d4134a45fb0":68,"s-701d3d066823ef9e":36,"s-75fb3e6c37120740":32,"s-39ad4ba877f30ada":24,"s-7c53138d1b7bf183":8,"s-f2966b005d5a3b8e":24,"s-new-46bfacb11b4e":19,"s-d128c0a0cf68b2cd":25};
const bucket='ysg-reader-media';
const hex=(bytes:Uint8Array)=>Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('');
async function hash(value:string){return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));}
async function rpc(name:string,payload:Record<string,unknown>){
 const r=await fetch(project+'/rest/v1/rpc/'+name,{method:'POST',headers:{...serviceHeaders,'Content-Type':'application/json'},body:JSON.stringify(payload)});
 if(!r.ok)throw new Error('service unavailable');return r.json();
}
Deno.serve(async req=>{
 const origin=req.headers.get('Origin')||'';
 const headers:Record<string,string>={'Access-Control-Allow-Origin':origins.has(origin)?origin:'https://ysg.lawinus.org','Access-Control-Allow-Methods':'GET,POST,PUT,OPTIONS','Access-Control-Allow-Headers':'authorization,content-type','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
 const response=(status:number,body:unknown)=>new Response(typeof body==='string'?body:JSON.stringify(body),{status,headers:{...headers,'Content-Type':typeof body==='string'?'text/plain; charset=utf-8':'application/json; charset=utf-8'}});
 try{
 if(!origins.has(origin))return response(403,'요청 출처를 확인해 주세요.');
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 const ip=req.headers.get('cf-connecting-ip')||req.headers.get('x-real-ip')||req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()||'shared';
 const clientDigest=await hash(service+'|ysg-ip|'+ip);
 if(mode==='visit'){
  if(req.method!=='POST')return response(405,'');
  const raw=await req.text();if(raw.length>1024)return response(413,'');
  const input=JSON.parse(raw);if(typeof input.browserKey!=='string'||!/^[0-9a-f]{64}$/.test(input.browserKey))return response(400,'');
  const token=hex(crypto.getRandomValues(new Uint8Array(32)));
  const result=await rpc('ysg_reader_visit',{owner_digest:await hash('ysg-owner|'+input.browserKey),session_digest:await hash(token),client_digest:clientDigest});
  if(result.limited)return new Response('잠시 뒤 다시 열어 주세요.',{status:429,headers:{...headers,'Retry-After':'60'}});
  return response(200,{token,expiresAt:result.expiresAt});
 }
 const token=(req.headers.get('Authorization')||'').replace(/^Bearer /,'');
 if(!/^[0-9a-f]{64}$/.test(token))return response(401,'열람 연결을 새로 시작해 주세요.');
 const digest=await hash(token);
 const gate=await rpc('ysg_reader_authorize',{session_digest:digest,client_digest:clientDigest});
 if(gate==='limited')return new Response('잠시 뒤 다시 열어 주세요.',{status:429,headers:{...headers,'Retry-After':'60'}});
 if(gate!=='allow')return response(401,'열람 연결을 새로 시작해 주세요.');
 const params=new URL(req.url).searchParams;
 const edition=params.get('edition');
 if(edition!==current&&edition!==legacy)return response(404,'판본을 찾을 수 없습니다.');
 const prefix=edition, pageLimit=edition===current?203:209;
 if(mode==='notes'){
  if(!['GET','PUT'].includes(req.method))return response(405,'');
  let page=null,body=null;
  if(req.method==='PUT'){
   const raw=await req.text();if(raw.length>60000)return response(413,'');
   const input=JSON.parse(raw);page=input.page;body=input.body;
   if(!Number.isInteger(page)||page<1||page>pageLimit||typeof body!=='string'||body.length>12000)return response(400,'메모 내용을 확인해 주세요.');
  }
  return response(200,await rpc(edition===current?'ysg_ver20_reader_notes':'ysg_reader_notes',{session_digest:digest,edition_input:edition,page_input:page,body_input:body}));
 }
 if(req.method!=='GET')return response(405,'');
 const meta=params.get('metadata'),p=params.get('page')||'',src=params.get('source'),caseKey=params.get('case'),lawKey=params.get('law');
 let path='',type='';
 if(meta==='search'){
 const q=(params.get('q')||'').trim().slice(0,120);if(q.length<2)return response(200,{results:[]});
 const object=await fetch(project+'/storage/v1/object/authenticated/'+bucket+'/'+prefix+'/metadata/search.json',{headers:serviceHeaders});if(!object.ok)return response(503,'검색 자료를 열 수 없습니다.');
 const rows=await object.json();const needle=q.toLocaleLowerCase().replace(/\s+/g,'');
 return response(200,{results:rows.filter((v:{text:string})=>v.text.toLocaleLowerCase().replace(/\s+/g,'').includes(needle)).slice(0,80).map((v:{page:number;text:string})=>({page:v.page,text:v.text}))});
 }
 if(['catalog','citations','review-manifest','review-profile'].includes(meta||'') || (edition===current&&['review-index','review-details'].includes(meta||''))){path=prefix+'/metadata/'+meta+'.json';type='application/json';}
 else if(meta==='page'&&/^[1-9][0-9]{0,2}$/.test(p)&&Number(p)<=pageLimit){path=prefix+'/metadata/pages/'+p+'.json';type='application/json';}
 else if(meta==='reference'&&src&&/^[A-Za-z0-9_-]{1,80}$/.test(src)){path=prefix+'/references/manifests/'+src+'.json';type='application/json';}
 else if(meta==='case'&&caseKey&&/^[A-Za-z0-9가-힣_.-]{1,100}$/.test(caseKey)){path=prefix+'/cases/case-'+hex(new TextEncoder().encode(caseKey))+'.json';type='application/json';}
 else if(meta==='law'&&lawKey&&/^[A-Za-z0-9_-]{1,100}$/.test(lawKey)){path=prefix+'/laws/'+lawKey+'.json';type='application/json';}
 else if(meta===null&&src&&/^[A-Za-z0-9_-]{1,80}$/.test(src)&&/^[1-9][0-9]{0,3}$/.test(p)){path=(edition===current&&Number(p)<=Number(reusedPages[src]||0)?legacy:prefix)+'/references/pages/'+src+'/'+p+'.webp';type='image/webp';}
 else if(meta===null&&src===null&&/^[1-9][0-9]{0,2}$/.test(p)&&Number(p)<=pageLimit){path=prefix+'/pages/'+p+'.webp';type='image/webp';}
 else return response(404,'자료를 찾을 수 없습니다.');
 const object=await fetch(project+'/storage/v1/object/authenticated/'+bucket+'/'+path,{headers:serviceHeaders});
 if(!object.ok)return response(object.status===400||object.status===404?404:503,'자료를 열 수 없습니다.');
 return new Response(object.body,{headers:{...headers,'Content-Type':type,'Content-Disposition':'inline'}});
 }catch{return response(503,'요청을 처리하지 못했습니다. 다시 시도해 주세요.');}
});


