import express from 'express';
import cors from 'cors';
import sqlite3 from 'sqlite3';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import path from 'path';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { VIXARA_CATALOG } from './catalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('Set JWT_SECRET to a strong value of at least 32 characters before starting.');
  process.exit(1);
}
const app=express();
app.use(cors({origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map(x=>x.trim()) : true}));
app.use(express.json({limit:'25mb'}));
app.use(express.urlencoded({extended:true,limit:'25mb'}));
const db=new sqlite3.Database(process.env.DB_PATH || path.join(__dirname,'vixara.db'));
const run=(sql,args=[])=>new Promise((resolve,reject)=>db.run(sql,args,function(err){err?reject(err):resolve({changes:this.changes,lastID:this.lastID});}));
const get=(sql,args=[])=>new Promise((resolve,reject)=>db.get(sql,args,(err,row)=>err?reject(err):resolve(row)));
const all=(sql,args=[])=>new Promise((resolve,reject)=>db.all(sql,args,(err,rows)=>err?reject(err):resolve(rows)));
const wrap=handler=>async(req,res,next)=>{try{await handler(req,res,next);}catch(e){next(e);}};
const statuses=['Available','Coming Soon','Coming Back','Out of Stock'];
const clean=(value,max=300)=>typeof value==='string'?value.trim().slice(0,max):'';
async function migrate(table,cols){
  const exists=new Set((await all('PRAGMA table_info('+table+')')).map(c=>c.name));
  for(const [name,type] of Object.entries(cols))if(!exists.has(name))await run('ALTER TABLE '+table+' ADD COLUMN '+name+' '+type);
}
async function initialize(){
  await run('CREATE TABLE IF NOT EXISTS AdminUsers (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, password TEXT NOT NULL)');
  await run("CREATE TABLE IF NOT EXISTS Products (id TEXT PRIMARY KEY, brand TEXT NOT NULL, name TEXT NOT NULL, price REAL NOT NULL, size TEXT, category TEXT, color TEXT, img TEXT, images TEXT, status TEXT DEFAULT 'Available', drop_date TEXT)");
  await migrate('Products',{images:'TEXT',status:"TEXT DEFAULT 'Available'",drop_date:'TEXT',color:'TEXT'});
  await run('CREATE TABLE IF NOT EXISTS Leads (id INTEGER PRIMARY KEY AUTOINCREMENT,email TEXT NOT NULL,size TEXT,comms_preference TEXT,product_id TEXT,created_at DATETIME DEFAULT CURRENT_TIMESTAMP)');
  await migrate('Leads',{product_id:'TEXT'});
  await run('CREATE TABLE IF NOT EXISTS Feedback (id INTEGER PRIMARY KEY AUTOINCREMENT,reason TEXT NOT NULL,product_id TEXT,created_at DATETIME DEFAULT CURRENT_TIMESTAMP)');
  await migrate('Feedback',{product_id:'TEXT'});
  await run('CREATE TABLE IF NOT EXISTS Quotes (id TEXT PRIMARY KEY, product_id TEXT, price REAL, discount_percent INTEGER, expires_at TEXT)');
  await run('CREATE TABLE IF NOT EXISTS CatalogMeta (key TEXT PRIMARY KEY, value TEXT)');
  const envUser=clean(process.env.ADMIN_USERNAME,100);
  const envPass=process.env.ADMIN_PASSWORD||'';
  const admin=await get('SELECT COUNT(*) AS count FROM AdminUsers');
  if(!admin.count){
    const username=envUser||'admin';
    if(envPass.length<8||Buffer.byteLength(envPass)>72)throw new Error('For a new database, set ADMIN_PASSWORD (8–72 bytes).');
    await run('INSERT INTO AdminUsers(username,password) VALUES(?,?)',[username,await bcrypt.hash(envPass,12)]);
    console.log('Admin user created:',username);
  }else if(envUser&&envPass.length>=8&&Buffer.byteLength(envPass)<=72){
    const existing=await get('SELECT * FROM AdminUsers WHERE username=?',[envUser]);
    const hash=await bcrypt.hash(envPass,12);
    if(existing){
      await run('UPDATE AdminUsers SET password=? WHERE id=?',[hash,existing.id]);
    }else{
      await run('INSERT INTO AdminUsers(username,password) VALUES(?,?)',[envUser,hash]);
    }
    console.log('Admin credentials synced from environment for:',envUser);
  }
  if(!await get("SELECT value FROM CatalogMeta WHERE key='seeded'")){
    await run('BEGIN');
    try{
      const {count}=await get('SELECT COUNT(*) AS count FROM Products');
      if(!count){
        for(const p of VIXARA_CATALOG)await run('INSERT INTO Products(id,brand,name,price,size,category,color,img,images,status,drop_date) VALUES(?,?,?,?,?,?,?,?,?,?,?)',[p.id,p.brand,p.name,p.price,p.size,p.category,p.color,p.img,JSON.stringify(p.images),p.status,p.drop_date]);
      }
      await run("INSERT INTO CatalogMeta(key,value) VALUES('seeded','1')");
      await run('COMMIT');
    }catch(e){await run('ROLLBACK');throw e;}
  }
}
function authorize(req,res,next){
  const token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
  if(!token)return res.status(401).json({error:'Sign in first'});
  try{req.user=jwt.verify(token,JWT_SECRET);next();}catch{res.status(403).json({error:'Session expired. Please sign in again.'});}
}
function format(p){
  let images=[];
  try{images=JSON.parse(p.images||'[]');}catch{}
  if(!Array.isArray(images)||!images.length)images=p.img?[p.img]:[];
  return {...p,images,img:p.img||images[0]||'',status:p.status||'Available',drop_date:p.drop_date||''};
}
function validImage(s){return typeof s==='string'&&(/^(https:\/\/|\/images\/|data:image\/(jpeg|png|webp);base64,)/i.test(s))&&s.length<=12000000;}
function productPayload(body,id){
  const brand=clean(body.brand),name=clean(body.name),price=Number(body.price),size=clean(body.size,40),category=clean(body.category,80),color=clean(body.color,80),status=body.status||'Available',drop_date=clean(body.drop_date,150);
  const images=(Array.isArray(body.images)&&body.images.length?body.images:[body.img]).filter(Boolean);
  if(!/^[A-Za-z0-9_-]{1,80}$/.test(id)||!brand||!name||!Number.isFinite(price)||price<=0||!size||!category||!statuses.includes(status)||!images.length||images.length>8||!images.every(validImage))return null;
  return {id,brand,name,price,size,category,color,status,drop_date,img:images[0],images};
}
const attempts=new Map();
app.post('/api/login',wrap(async(req,res)=>{
  const key=req.ip,now=Date.now();
  for(const [k,v] of attempts)if(v.until<now)attempts.delete(k);
  const entry=attempts.get(key)||{count:0,until:now+900000};
  if(entry.count>=10)return res.status(429).json({error:'Too many attempts. Please try again in 15 minutes.'});
  const {username,password}=req.body||{};
  if(typeof username!=='string'||typeof password!=='string'||Buffer.byteLength(password)>72)return res.status(400).json({error:'Invalid credentials'});
  const user=await get('SELECT * FROM AdminUsers WHERE username=?',[username]);
  if(!user||!await bcrypt.compare(password,user.password)){entry.count++;attempts.set(key,entry);return res.status(401).json({error:'Invalid credentials'});}
  attempts.delete(key);
  res.json({token:jwt.sign({username:user.username},JWT_SECRET,{expiresIn:'12h'})});
}));
app.get('/api/products',wrap(async(req,res)=>res.json((await all('SELECT * FROM Products ORDER BY rowid')).map(format))));
app.post('/api/products',authorize,wrap(async(req,res)=>{
  const p=productPayload(req.body||{},clean(req.body?.id,80));
  if(!p)return res.status(400).json({error:'Invalid product information or image'});
  if(await get('SELECT id FROM Products WHERE id=?',[p.id]))return res.status(409).json({error:'SKU already exists'});
  await run('INSERT INTO Products(id,brand,name,price,size,category,color,img,images,status,drop_date) VALUES(?,?,?,?,?,?,?,?,?,?,?)',[p.id,p.brand,p.name,p.price,p.size,p.category,p.color,p.img,JSON.stringify(p.images),p.status,p.drop_date]);
  res.status(201).json(p);
}));
app.put('/api/products/:id',authorize,wrap(async(req,res)=>{
  const existing=await get('SELECT * FROM Products WHERE id=?',[req.params.id]);
  if(!existing)return res.status(404).json({error:'Product not found'});
  const p=productPayload({...format(existing),...req.body},req.params.id);
  if(!p)return res.status(400).json({error:'Invalid product information or image'});
  await run('UPDATE Products SET brand=?,name=?,price=?,size=?,category=?,color=?,img=?,images=?,status=?,drop_date=? WHERE id=?',[p.brand,p.name,p.price,p.size,p.category,p.color,p.img,JSON.stringify(p.images),p.status,p.drop_date,p.id]);
  res.json(p);
}));
app.delete('/api/products/:id',authorize,wrap(async(req,res)=>{
  const result=await run('DELETE FROM Products WHERE id=?',[req.params.id]);
  res.status(result.changes?200:404).json(result.changes?{deleted:true}:{error:'Product not found'});
}));
app.get('/api/leads',authorize,wrap(async(req,res)=>res.json(await all('SELECT * FROM Leads ORDER BY created_at DESC'))));
app.get('/api/feedback',authorize,wrap(async(req,res)=>res.json(await all('SELECT * FROM Feedback ORDER BY created_at DESC'))));
async function notifyAdminWhatsApp(message){
  const to=(process.env.ADMIN_WHATSAPP_NUMBER||'').replace(/\D/g,'');
  if(!to)return;
  // Option 1: Free personal WhatsApp alert via CallMeBot
  if(process.env.CALLMEBOT_API_KEY){
    const url=`https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(to)}&text=${encodeURIComponent(message)}&apikey=${encodeURIComponent(process.env.CALLMEBOT_API_KEY)}`;
    const r=await fetch(url,{signal:AbortSignal.timeout(10000)});
    if(!r.ok)throw new Error('CallMeBot WhatsApp HTTP '+r.status);
    return;
  }
  // Option 2: Official Meta WhatsApp Cloud API
  if(process.env.WHATSAPP_TOKEN&&process.env.WHATSAPP_PHONE_ID){
    const r=await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(process.env.WHATSAPP_PHONE_ID)}/messages`,{
      method:'POST',
      headers:{Authorization:`Bearer ${process.env.WHATSAPP_TOKEN}`,'Content-Type':'application/json'},
      body:JSON.stringify({messaging_product:'whatsapp',to,type:'text',text:{body:message}}),
      signal:AbortSignal.timeout(10000),
    });
    if(!r.ok)throw new Error('Meta WhatsApp HTTP '+r.status);
  }
}
app.post('/api/interest',wrap(async(req,res)=>{
  const body=req.body||{},channel=body.commsPreference||body.channel||(String(body.email||'').includes('@')?'Email':'WhatsApp');
  const value=clean(body.contact||body.email,200),size=clean(body.size,40),product=clean(body.productId,80);
  if(!['Email','WhatsApp','SMS'].includes(channel)||(channel==='Email'?!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value):!/^\d{10,15}$/.test(value)))return res.status(400).json({error:'Please enter valid contact information.'});
  if(product&&!await get('SELECT id FROM Products WHERE id=?',[product]))return res.status(404).json({error:'Product no longer exists'});
  await run('INSERT INTO Leads(email,size,comms_preference,product_id) VALUES(?,?,?,?)',[value,size,channel,product||null]);
  const {count}=await get('SELECT COUNT(*) AS count FROM Leads');
  const alertText=`New Vixara Interest #${count}\nProduct: ${product||'General'}\nSize: ${size||'N/A'}\nVia: ${channel}\nContact: ${value}`;
  notifyAdminWhatsApp(alertText).catch(err=>console.error('WhatsApp alert failed:',err.message));
  res.json({success:true,interestCount:count});
}));
app.post('/api/feedback',wrap(async(req,res)=>{
  const reason=clean(req.body?.reason,1000),product=clean(req.body?.productId,80);
  if(!reason)return res.status(400).json({error:'Feedback is required'});
  await run('INSERT INTO Feedback(reason,product_id) VALUES(?,?)',[reason,product||null]);
  res.json({success:true});
}));
app.post('/api/negotiate',wrap(async(req,res)=>{
  const p=await get('SELECT * FROM Products WHERE id=?',[clean(req.body?.productId,80)]);
  if(!p||p.status!=='Available')return res.status(404).json({error:'This piece is unavailable for negotiation.'});
  const offer=Number(req.body?.proposedPrice),price=Number(p.price);
  if(!Number.isFinite(offer)||offer<=0||!Number.isFinite(price)||price<=0)return res.status(400).json({error:'Invalid offer'});
  const floor=Math.ceil(price*.8);
  if(offer>=floor){
    const agreedPrice=Math.min(price,offer),discountPercent=Math.round((price-agreedPrice)/price*100),code='VX-QUOTE-'+randomUUID().slice(0,12).toUpperCase(),expiresAt=new Date(Date.now()+86400000).toISOString();
    await run('INSERT INTO Quotes(id,product_id,price,discount_percent,expires_at) VALUES(?,?,?,?,?)',[code,p.id,agreedPrice,discountPercent,expiresAt]);
    res.json({decision:'ACCEPTED',agreedPrice,discountPercent,promoCode:code,expiresAt,message:'Price quote accepted. Please contact Vixara before purchasing.'});
  }else{
    const ratio=Number(req.body?.round)>1?.82:.88;
    const counterPrice=Math.ceil(price*ratio);
    res.json({decision:'COUNTER_OFFER',counterPrice,discountPercent:Math.round((price-counterPrice)/price*100),message:'Suggested private price: ₹'+counterPrice});
  }
}));
// Launch eligibility only. Real Shopify deployment requires a separately authorized API integration.
app.post('/api/launch',authorize,wrap(async(req,res)=>{
  const price=Number(req.body?.priceInput);
  if(!Number.isFinite(price)||price<=0)return res.status(400).json({error:'Invalid launch price'});
  const {count}=await get('SELECT COUNT(*) AS count FROM Leads');
  res.json({success:false,eligible:count>=50,interestCount:count,warning:count<50?'Only '+count+' expressions of interest; recommended threshold is 50.':'Threshold reached. Shopify publication is not configured.'});
}));
async function imageInputToBlob(input){
  if(typeof input!=='string'||!input.trim())throw new Error('Missing image data');
  if(input.startsWith('data:image/')){
    const match=input.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i);
    if(!match)throw new Error('Unsupported image format. Use JPEG, PNG, or WEBP.');
    const mime=match[1].toLowerCase()==='image/jpg'?'image/jpeg':match[1].toLowerCase();
    return new Blob([Buffer.from(match[2],'base64')],{type:mime});
  }
  if(input.startsWith('/images/')){
    const filename=path.basename(input);
    const filePath=path.resolve(__dirname,'../public/images',filename);
    const data=await fs.readFile(filePath);
    const ext=path.extname(filename).toLowerCase();
    const mime=ext==='.png'?'image/png':ext==='.webp'?'image/webp':'image/jpeg';
    return new Blob([data],{type:mime});
  }
  if(/^https:\/\//i.test(input)){
    const resp=await fetch(input,{signal:AbortSignal.timeout(15000)});
    if(!resp.ok)throw new Error('Could not load garment image');
    const mime=resp.headers.get('content-type')?.split(';')[0]||'image/jpeg';
    return new Blob([await resp.arrayBuffer()],{type:mime});
  }
  throw new Error('Invalid image source');
}
app.post('/api/try-on',wrap(async(req,res)=>{
  const personImage=req.body?.personImage;
  const garmentImage=req.body?.garmentImage;
  const garmentDescription=clean(req.body?.garmentDescription,200)||'Indian ethnic kurthi dress, full length';
  if(!personImage||!garmentImage)return res.status(400).json({error:'Both your photo and the kurthi image are required.'});
  let personBlob,garmentBlob;
  try{
    [personBlob,garmentBlob]=await Promise.all([imageInputToBlob(personImage),imageInputToBlob(garmentImage)]);
  }catch(e){
    return res.status(400).json({error:e.message||'Invalid image data'});
  }
  try{
    const {Client,handle_file}=await import('@gradio/client');
    const options=process.env.HF_TOKEN?{hf_token:process.env.HF_TOKEN}:{};
    const client=await Client.connect('yisol/IDM-VTON',options);
    const result=await client.predict('/tryon',{
      dict:{background:handle_file(personBlob),layers:[],composite:null},
      garm_img:handle_file(garmentBlob),
      garment_des:garmentDescription,
      is_checked:true,
      is_checked_crop:false,
      denoise_steps:30,
      seed:42,
    });
    const outputItem=Array.isArray(result?.data)?result.data[0]:null;
    const outputUrl=typeof outputItem==='string'?outputItem:outputItem?.url;
    if(!outputUrl)return res.status(502).json({error:'AI model did not return a fitted image. Please try again.'});
    const outResp=await fetch(outputUrl,{signal:AbortSignal.timeout(25000)});
    if(!outResp.ok)return res.status(502).json({error:'Could not retrieve the generated try-on image.'});
    const outMime=outResp.headers.get('content-type')?.split(';')[0]||'image/png';
    const base64=Buffer.from(await outResp.arrayBuffer()).toString('base64');
    res.json({image:`data:${outMime};base64,${base64}`});
  }catch(e){
    const msg=String(e?.message||e||'');
    console.error('AI try-on error:',msg);
    if(/quota|rate limit|zerogpu|too many|busy|queue/i.test(msg)){
      return res.status(429).json({error:'The free AI try-on GPU queue is busy or rate-limited right now. Please try again in a minute, or add a free HF_TOKEN in Render settings.'});
    }
    res.status(503).json({error:'AI try-on service is temporarily unavailable. You can still use the manual preview.'});
  }
}));
app.get('/api/health',(req,res)=>res.json({status:'ok'}));
app.use((err,req,res,next)=>{console.error(err.message);res.status(500).json({error:'Server could not complete the request'});});
initialize().then(()=>app.listen(process.env.PORT||3000,()=>console.log('Vixara API ready on port '+(process.env.PORT||3000)))).catch(err=>{console.error('Startup failed:',err.message);process.exit(1);});
