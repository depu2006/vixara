import { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Heart, Search, X, Menu, Clock, Shirt, Sparkles, MessageCircle, Mail, CheckCircle2, SlidersHorizontal, Image as ImageIcon, ShieldCheck } from 'lucide-react';
import { VIXARA_CATALOG, attachViews } from './src/data/catalog.js';
import { api, post } from './src/api.js';
import TryOnStudio from './src/TryOnStudio.jsx';
import './src/editorial.css';

const money = n => new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR',maximumFractionDigits:0}).format(Number(n) || 0);
const available = p => p.status === 'Available';
const statusName = status => ({'Available':'In stock','Coming Soon':'Coming soon','Coming Back':'Restocking','Out of Stock':'Sold out'}[status] || status);
const localProducts = attachViews(VIXARA_CATALOG);

function useSaved() {
  const [ids, setIds] = useState(() => {
    try { const saved = JSON.parse(localStorage.getItem('vixara.saved.v2')); return Array.isArray(saved) ? saved : []; } catch { return []; }
  });
  useEffect(() => { try {localStorage.setItem('vixara.saved.v2', JSON.stringify(ids));} catch {} }, [ids]);
  return [ids, id => setIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev,id])];
}

function useCatalog() {
  const [products,setProducts] = useState(localProducts);
  const [source,setSource] = useState('loading');
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    let active = true;
    api('products',{signal:controller.signal}).then(data => {
      if (!active) return;
      if (!Array.isArray(data)) throw new Error('Invalid catalog');
      // Preserve real photos when connecting to the former mock-only API.
      const legacy = data.some(p => /^VX-100[1-4]$/.test(p.id) && p.img?.includes('unsplash.com'));
      const rows = legacy ? [...VIXARA_CATALOG, ...data.filter(p => !VIXARA_CATALOG.some(x=>x.id===p.id) && p.img && !p.img.includes('unsplash.com'))] : data;
      setProducts(attachViews(rows.map(p => ({...p, price:Number(p.price), color:p.color || VIXARA_CATALOG.find(x=>x.id===p.id)?.color || 'Other'}))));
      setSource(legacy ? 'legacy' : 'live');
    }).catch(() => {if(active) setSource('local');}).finally(()=>clearTimeout(timeout));
    return () => {active=false;controller.abort();clearTimeout(timeout);};
  },[]);
  return {products,source};
}

function Reveal({children,className='',delay=0,direction='up',as:Tag='div'}) {
  const ref=useRef(null);
  const [shown,setShown]=useState(false);
  useEffect(()=>{
    const el=ref.current;
    if(!el)return;
    if(typeof IntersectionObserver==='undefined'){setShown(true);return;}
    const io=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting){setShown(true);io.disconnect();}
    },{threshold:0.12,rootMargin:'0px 0px -30px 0px'});
    io.observe(el);
    return ()=>io.disconnect();
  },[]);
  return <Tag ref={ref} className={`vx-reveal vx-reveal-${direction} ${shown?'is-visible':''} ${className}`} style={delay?{transitionDelay:`${delay}ms`}:undefined}>{children}</Tag>;
}

function MoreDetailsSection({products}) {
  const craftPhoto=products.find(p=>p.id==='VX-1003')||products[2]||products[0];
  const pillars=[
    {num:'01',title:'Pure Fabrics',text:'Breathable cottons, soft blends, and rich drapes handpicked for effortless all-day comfort.'},
    {num:'02',title:'Artisan Prints',text:'Timeless botanical, paisley, and festive motifs crafted with fine attention to detail.'},
    {num:'03',title:'Tailored Fit',text:'Flattering straight kurtis and peplum silhouettes cut to move gracefully with you.'},
    {num:'04',title:'Curated Drops',text:'Small-batch seasonal pieces with AI virtual try-on and personal styling concierge.'},
  ];
  return <section className="vx-craft" aria-label="More details about Vixara craftsmanship">
    <svg className="vx-craft-floral" viewBox="0 0 180 180" fill="none" aria-hidden="true">
      <path d="M12 12 C52 38, 86 78, 128 168" stroke="currentColor" strokeWidth="1" opacity="0.45"/>
      <path d="M56 54 C38 42, 22 48, 28 66 C34 78, 52 72, 56 54Z" stroke="currentColor" strokeWidth="1" opacity="0.45"/>
      <path d="M74 78 C96 64, 114 70, 108 90 C102 104, 82 96, 74 78Z" stroke="currentColor" strokeWidth="1" opacity="0.4"/>
      <path d="M98 118 C76 112, 66 128, 78 142 C88 152, 102 138, 98 118Z" stroke="currentColor" strokeWidth="1" opacity="0.38"/>
      <circle cx="42" cy="59" r="3" fill="currentColor" opacity="0.35"/>
      <circle cx="93" cy="82" r="2.5" fill="currentColor" opacity="0.35"/>
    </svg>
    <Reveal direction="up" className="vx-craft-head">
      <h2>More Details For You</h2>
      <svg className="vx-craft-swoosh" viewBox="0 0 260 28" fill="none" aria-hidden="true">
        <path d="M14 23 C82 4, 168 2, 246 20" stroke="url(#vxGoldArc)" strokeWidth="2.4" strokeLinecap="round"/>
        <path d="M14 23 C36 17, 58 14, 78 13" stroke="url(#vxGoldArc)" strokeWidth="1.4" strokeLinecap="round" opacity="0.7"/>
        <defs>
          <linearGradient id="vxGoldArc" x1="14" y1="20" x2="246" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#c9a568"/>
            <stop offset="55%" stopColor="#e2c58a"/>
            <stop offset="100%" stopColor="#c9a568" stopOpacity="0"/>
          </linearGradient>
        </defs>
      </svg>
    </Reveal>
    <div className="vx-craft-layout">
      <Reveal direction="left" className="vx-craft-about">
        <h3>About the Craft</h3>
        <div className="vx-craft-photo">
          {craftPhoto&&<ProductImage product={craftPhoto} loading="lazy"/>}
        </div>
        <p>Every Vixara piece is thoughtfully selected for fabric integrity, enduring color, and refined everyday elegance. From morning gatherings to festive evenings, our kurtis are designed to feel as remarkable as they look.</p>
      </Reveal>
      <div className="vx-craft-grid">
        {pillars.map((item,i)=><Reveal key={item.num} direction="right" delay={i*90} className="vx-craft-card">
          <span className="vx-craft-num">{item.num}</span>
          <h4>{item.title}</h4>
          <p>{item.text}</p>
        </Reveal>)}
      </div>
    </div>
  </section>;
}

function SculptureTopSvg() {
  return <svg className="vx-sculpture-svg" viewBox="0 0 240 250" fill="none" aria-hidden="true">
    {/* Outer sculpted marble crown & draped veil */}
    <path d="M56 226 C40 198, 42 162, 58 134 C44 126, 38 106, 48 82 C62 46, 90 18, 120 14 C150 18, 178 46, 192 82 C202 106, 196 126, 182 134 C198 162, 200 198, 184 226" stroke="#efe6d5" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M96 20 C108 14, 132 14, 144 20" stroke="#efe6d5" strokeWidth="1.3" strokeLinecap="round" opacity="0.85"/>
    {/* Fractured lower stone edge */}
    <path d="M56 226 C72 232, 86 218, 102 222 C118 226, 130 212, 148 216 C164 220, 174 230, 184 226" stroke="#efe6d5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M62 218 C78 222, 92 210, 108 214 C124 218, 136 206, 152 210 C166 214, 174 220, 180 217" stroke="#efe6d5" strokeWidth="1.15" strokeLinecap="round" opacity="0.75"/>
    {/* Classical drapery folds & inverted brow/nose contour */}
    <path d="M70 132 C86 98, 154 98, 170 132" stroke="#efe6d5" strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M104 148 C114 142, 126 142, 136 148" stroke="#efe6d5" strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M106 160 C115 166, 125 166, 134 160" stroke="#efe6d5" strokeWidth="1.3" strokeLinecap="round"/>
    <path d="M116 174 C112 186, 116 196, 122 200 C128 196, 132 186, 128 174" stroke="#efe6d5" strokeWidth="1.4" strokeLinecap="round"/>
    {/* Side curls & hatching */}
    <path d="M54 156 C40 162, 38 178, 50 184 C42 192, 46 206, 58 208" stroke="#efe6d5" strokeWidth="1.35" strokeLinecap="round"/>
    <path d="M186 156 C200 162, 202 178, 190 184 C198 192, 194 206, 182 208" stroke="#efe6d5" strokeWidth="1.35" strokeLinecap="round"/>
    <path d="M76 64 L88 54 M82 72 L94 62 M152 54 L164 64 M148 62 L160 72 M52 108 L64 114 M176 114 L188 108" stroke="#efe6d5" strokeWidth="1" strokeLinecap="round" opacity="0.65"/>
  </svg>;
}

function SculptureBottomSvg() {
  return <svg className="vx-sculpture-svg" viewBox="0 0 240 240" fill="none" aria-hidden="true">
    {/* Fractured upper stone edge */}
    <path d="M54 44 C70 36, 84 46, 100 38 C118 30, 132 38, 150 28 C166 20, 178 26, 188 20" stroke="#efe6d5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M58 52 C74 44, 88 54, 104 46 C122 38, 136 46, 154 36 C168 28, 178 34, 184 30" stroke="#efe6d5" strokeWidth="1.15" strokeLinecap="round" opacity="0.75"/>
    {/* Classical nose, lips, jawline & neck */}
    <path d="M54 44 C48 62, 54 78, 66 86 C68 112, 86 138, 120 142 C154 138, 172 112, 174 86 C186 78, 192 52, 188 20" stroke="#efe6d5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    {/* Nose */}
    <path d="M118 52 C116 68, 112 78, 108 84 C112 89, 128 89, 132 84 C128 78, 124 68, 122 52" stroke="#efe6d5" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round"/>
    {/* Lips */}
    <path d="M104 102 C112 97, 117 100, 120 102 C123 100, 128 97, 136 102" stroke="#efe6d5" strokeWidth="1.45" strokeLinecap="round"/>
    <path d="M105 104 C114 111, 126 111, 135 104" stroke="#efe6d5" strokeWidth="1.35" strokeLinecap="round"/>
    <path d="M112 116 C117 119, 123 119, 128 116" stroke="#efe6d5" strokeWidth="1.1" strokeLinecap="round" opacity="0.8"/>
    {/* Neck & base */}
    <path d="M74 116 C76 146, 70 176, 62 194 C78 220, 162 220, 178 194 C170 172, 166 144, 166 116" stroke="#efe6d5" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round"/>
    {/* Woodcut hatching */}
    <path d="M78 178 L88 190 M84 174 L94 186 M152 186 L162 174 M146 190 L156 178 M112 208 C120 212, 130 212, 138 208" stroke="#efe6d5" strokeWidth="1" strokeLinecap="round" opacity="0.65"/>
  </svg>;
}

function MoreThanATrendSection() {
  return <section className="vx-trend" aria-label="Vixara Fashion — Why It's More Than a Trend">
    <div className="vx-trend-grid">
      <Reveal direction="left" className="vx-trend-col vx-trend-left">
        <p>Vixara Fashion looks beyond fleeting fast-fashion excess. Mindful, lasting Indian wear crafted with care is no longer a niche choice — it is the heart of everyday elegance.</p>
        <div className="vx-trend-rule vx-rule-top" aria-hidden="true">
          <span className="vx-trend-cross"/>
        </div>
      </Reveal>
      <div className="vx-trend-center">
        <Reveal direction="up" className="vx-trend-half vx-trend-top">
          <SculptureTopSvg/>
        </Reveal>
        <Reveal direction="up" delay={120} className="vx-trend-heading">
          <span className="vx-kicker">Vixara Fashion</span>
          <h2>Why It’s More<br/>Than a Trend</h2>
        </Reveal>
        <Reveal direction="up" delay={200} className="vx-trend-half vx-trend-bottom">
          <SculptureBottomSvg/>
        </Reveal>
      </div>
      <Reveal direction="right" delay={100} className="vx-trend-col vx-trend-right">
        <div className="vx-trend-rule vx-rule-bottom" aria-hidden="true">
          <span className="vx-trend-cross"/>
        </div>
        <p>From breathable natural cottons to small-batch botanical prints and thoughtful tailoring, every Vixara kurti is made to be worn, loved, and re-styled season after season.</p>
      </Reveal>
    </div>
  </section>;
}

function EditorialMarquee() {
  const items=['New Season Edit','Handpicked Kurtis','AI Virtual Try-On','Private Concierge','Timeless Silhouettes'];
  const track=[...items,...items];
  return <div className="vx-marquee" aria-hidden="true">
    <div className="vx-marquee-track">
      {track.map((text,i)=><span key={i}>{text}<em className="vx-marquee-dot">✦</em></span>)}
    </div>
  </div>;
}

function ProductImage({product, ...props}) {
  const [failed,setFailed] = useState(false);
  useEffect(()=>setFailed(false),[product.img]);
  return !product.img || failed ? <div className="vx-image-fallback"><ImageIcon size={28}/><span>Image unavailable</span></div> :
    <img src={product.img} alt={product.name} onError={()=>setFailed(true)} {...props}/>;
}

function Dialog({title,children,onClose,wide=false}) {
  const ref=useRef(null), closeRef=useRef(onClose);
  closeRef.current=onClose;
  useEffect(()=>{
    const previous=document.activeElement, priorOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    ref.current?.focus();
    function keys(e) {
      if(e.key==='Escape') closeRef.current();
      if(e.key==='Tab'){
        const els=Array.from(ref.current?.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select,textarea,[tabindex="0"]')||[]).filter(el=>el.getClientRects().length);
        if(!els.length) return;
        if(e.shiftKey&&(document.activeElement===els[0]||document.activeElement===ref.current)){e.preventDefault();els.at(-1).focus();}
        else if(!e.shiftKey&&(document.activeElement===els.at(-1)||document.activeElement===ref.current)){e.preventDefault();els[0].focus();}
      }
    }
    document.addEventListener('keydown',keys);
    return ()=>{document.body.style.overflow=priorOverflow;document.removeEventListener('keydown',keys);previous?.focus?.();};
  },[]);
  return <div className="vx-dialog-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
    <section ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={'vx-dialog '+(wide?'vx-dialog-wide':'')}>
      <button className="vx-dialog-close" aria-label="Close dialog" onClick={onClose}><X size={21}/></button>
      {children}
    </section>
  </div>;
}

function ContactForm({product,privateAccess=false}) {
  const [channel,setChannel]=useState(privateAccess?'Email':'WhatsApp');
  const [contact,setContact]=useState('');
  const [size,setSize]=useState(product?.size||'M');
  const [state,setState]=useState('idle');
  const [error,setError]=useState('');
  async function submit(e){
    e.preventDefault();setState('busy');setError('');
    try {
      const value=channel==='Email'?contact.trim():contact.replace(/[\s+()-]/g,'');
      if(channel==='Email'?!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value):!/^\d{10,15}$/.test(value))throw new Error('Please enter a valid '+(channel==='Email'?'email address.':'mobile number.'));
      const data=await post('interest',{contact:value,size:privateAccess?'':size,commsPreference:channel,productId:product?.id,price:product?.price});
      if(!data.success)throw new Error(data.error||'Request could not be saved.');
      setState('success');
    }catch(e){setError(e.message);setState('idle');}
  }
  if(state==='success')return <div className="vx-form-success" role="status"><CheckCircle2 size={34}/><h3>Request received</h3><p>{privateAccess?'Your contact details have been recorded.':'Your interest has been recorded. This is not a confirmed order or stock reservation.'}</p></div>;
  return <form className="vx-form" onSubmit={submit}>
    {!privateAccess&&<label>Preferred size<select value={size} onChange={e=>setSize(e.target.value)}>{[...new Set([product?.size,'XS','S','M','L','XL','Free Size'].filter(Boolean))].map(s=><option key={s}>{s}</option>)}</select></label>}
    <label>Contact via<select value={channel} onChange={e=>{setChannel(e.target.value);setContact('');}}>{['WhatsApp','SMS','Email'].map(c=><option key={c}>{c}</option>)}</select></label>
    <label>{channel==='Email'?'Email address':'Mobile number'}<input required type={channel==='Email'?'email':'tel'} value={contact} onChange={e=>setContact(e.target.value)} placeholder={channel==='Email'?'you@example.com':'+91 98765 43210'}/></label>
    {error&&<p className="vx-error" role="alert">{error}</p>}
    <button className="vx-solid" disabled={state==='busy'}>{state==='busy'?'Sending…':privateAccess?'Request private access':'Send interest request'} <ArrowRight size={16}/></button>
    <small>Contact details are sent to the Vixara backend for follow-up.</small>
  </form>;
}

function OfferForm({product}) {
  const price=Number(product.price);
  const [offer,setOffer]=useState(Math.round(price*.88));
  const [round,setRound]=useState(1);
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function submit(e){
    e.preventDefault();setBusy(true);setError('');
    try{
      const data=await post('negotiate',{productId:product.id,originalPrice:price,proposedPrice:Number(offer),round});
      if(!['ACCEPTED','COUNTER_OFFER'].includes(data.decision))throw new Error(data.error||'Unable to evaluate offer.');
      setResult(data);
      if(data.decision==='COUNTER_OFFER'){setOffer(data.counterPrice);setRound(r=>r+1);}
    }catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  return <form className="vx-form" onSubmit={submit}>
    <p>Catalog price: <strong>{money(price)}</strong>. Submit your preferred price to Vixara's price negotiation service.</p>
    <label>Offer ({money(offer)})<input type="range" min={Math.max(1,Math.floor(price*.5))} max={price} step={1} value={offer} onChange={e=>setOffer(Number(e.target.value))}/></label>
    <label>Amount in INR<input type="number" required min={1} max={price} value={offer} onChange={e=>setOffer(e.target.value)}/></label>
    {error&&<p className="vx-error" role="alert">{error}</p>}
    {result&&<div className="vx-response" role="status"><strong>{result.decision==='ACCEPTED'?'Offer accepted':'Counter-offer'} · {money(result.agreedPrice??result.counterPrice)}</strong><p>{result.decision==='ACCEPTED'?'Quote reference: '+(result.promoCode||'Contact Vixara to confirm'):'You can submit this suggested price or another offer.'}</p><small>Quotes are not payment confirmations or verified checkout coupons.</small></div>}
    <button className="vx-solid" disabled={busy}>{busy?'Checking…':'Submit offer'}<ArrowRight size={16}/></button>
  </form>;
}

function FeedbackForm({product}) {
  const [reason,setReason]=useState('Price point too high');
  const [notes,setNotes]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [sent,setSent]=useState(false);
  async function submit(e){e.preventDefault();setBusy(true);setMessage('');try{const data=await post('feedback',{productId:product.id,reason:reason+(notes?' — '+notes:'')});if(!data.success)throw new Error('Feedback not saved');setSent(true);setMessage('Thank you. Your feedback has been recorded.');}catch(e){setMessage(e.message);}finally{setBusy(false);}}
  return <form className="vx-form" onSubmit={submit}><label>Reason<select value={reason} onChange={e=>setReason(e.target.value)}>{['Price point too high','Size unavailable','Not my personal style','Looking for another brand'].map(r=><option key={r}>{r}</option>)}</select></label><label>Notes (optional)<textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={3}/></label>{message&&<p role="status" className={sent?'vx-response':'vx-error'}>{message}</p>}<button className="vx-solid" disabled={busy||sent}>{sent?'Feedback received':busy?'Sending…':'Send feedback'}</button></form>;
}

function ProductDialog({product,initialTab='details',saved,toggle,onClose}) {
  const [tab,setTab]=useState(initialTab);
  const [view,setView]=useState(0);
  const views=product.views?.length?product.views:[{img:product.img,label:'Front'}];
  return <Dialog title={product.name} onClose={onClose} wide>
    <div className="vx-detail">
      <div className="vx-detail-media">
        {tab==='studio'?<TryOnStudio product={product}/>:<>
          <div className="vx-detail-image"><ProductImage product={{...product,img:views[view]?.img}} className={views[view]?.zoom?'vx-zoom':''}/>{views.length>1&&<><button aria-label="Previous image" className="vx-gallery-prev" onClick={()=>setView(v=>(v-1+views.length)%views.length)}><ChevronLeft size={20}/></button><button aria-label="Next image" className="vx-gallery-next" onClick={()=>setView(v=>(v+1)%views.length)}><ChevronRight size={20}/></button></>}</div>
          <div className="vx-thumbnails">{views.map((v,i)=><button key={i} className={i===view?'selected':''} onClick={()=>setView(i)} aria-label={'Show '+v.label}><img src={v.img} alt={v.label}/><span>{v.label}</span></button>)}</div>
        </>}
      </div>
      <div className="vx-detail-copy">
        <p className="vx-kicker">{product.brand} / {product.category}</p><h2>{product.name}</h2>
        <div className="vx-detail-price">{money(product.price)} <span>{statusName(product.status)}</span></div>
        <p className="vx-detail-meta">Size {product.size||'—'} &nbsp;·&nbsp; {product.id}</p>
        {product.drop_date&&<p className="vx-detail-meta">{product.drop_date}</p>}
        <div className="vx-detail-tabs" role="group" aria-label="Product actions">
          {[['details','Details'],['studio','Try on'],['interest','Contact'],...(available(product)?[['offer','Negotiate']]:[]),['feedback','Feedback']].map(([k,l])=><button className={tab===k?'selected':''} onClick={()=>setTab(k)} key={k}>{l}</button>)}
        </div>
        {tab==='details'&&<div className="vx-detail-actions"><p>Explore the details, save this piece to your personal edit, or contact Vixara for sizing and availability.</p><button className="vx-solid" onClick={()=>setTab('interest')}>{available(product)?'I’m interested':'Notify me / enquire'}<ArrowRight size={18}/></button>{available(product)&&<button className="vx-outline" onClick={()=>setTab('offer')}><MessageCircle size={17}/> Negotiate price</button>}<button className="vx-outline" onClick={()=>setTab('studio')}><Shirt size={17}/> Try-on studio</button></div>}
        {tab==='studio'&&<p>Upload a full-length photo — we detect head-to-ankles framing in your browser, then fit this kurthi onto you using AI.</p>}
        {tab==='interest'&&<ContactForm product={product}/>}
        {tab==='offer'&&<OfferForm product={product}/>}
        {tab==='feedback'&&<FeedbackForm product={product}/>}
        <button className="vx-save-line" onClick={()=>toggle(product.id)}><Heart size={17} fill={saved?'currentColor':'none'}/>{saved?'Saved — remove from wishlist':'Save to wishlist'}</button>
      </div>
    </div>
  </Dialog>;
}

function Dashboard({products,savedCount,onCollection,onVault,onSaved,onPrivate,onStudio,onOffer,onProduct}) {
  const first=products.find(p=>p.id==='VX-1002')||products[1];
  const second=products.find(p=>p.id==='VX-1001')||products[0];
  const [heroIndex,setHeroIndex]=useState(0);
  const [slideDir,setSlideDir]=useState('next');
  const rest=products.filter(p=>p.id!==first?.id&&p.id!==second?.id&&available(p)).slice(0,2);
  const showcase=[first,second,...rest].filter(Boolean);
  const hero=showcase[heroIndex%Math.max(1,showcase.length)];
  const prevHero=()=>{setSlideDir('prev');setHeroIndex(i=>(i-1+showcase.length)%showcase.length);};
  const nextHero=()=>{setSlideDir('next');setHeroIndex(i=>(i+1)%showcase.length);};
  const left=[{icon:ArrowDown,title:'Explore collection',sub:'Browse the current edit',action:onCollection},{icon:Clock,title:'The vault',sub:'Upcoming & returning pieces',action:onVault},{icon:Heart,title:'Your wishlist',sub:savedCount+' saved '+(savedCount===1?'piece':'pieces'),action:onSaved}];
  const right=[{icon:Shirt,title:'Try-on studio',sub:'Style a piece your way',action:onStudio},{icon:MessageCircle,title:'Price concierge',sub:'Request a personal quote',action:onOffer},{icon:Mail,title:'Private access',sub:'Stay close to new releases',action:onPrivate}];
  function NavTiles({items}){return <div className="vx-portal-links">{items.map(({icon:Icon,title,sub,action})=><button className="vx-portal-link" onClick={action} key={title}><span className="vx-portal-icon"><Icon size={19} strokeWidth={1.45}/></span><span><strong>{title}</strong><small>{sub}</small></span><ArrowUpRight className="vx-tile-arrow" size={15}/></button>)}</div>;}
  return <section className="vx-dashboard" aria-label="Vixara showroom dashboard">
    <div className="vx-dashboard-title"><p className="vx-kicker">The Vixara wardrobe</p><h1>Dress in your <em>element.</em></h1></div>
    <div className="vx-portal">
      <NavTiles items={left}/>
      <div className="vx-showcase">
        {hero?<><div className="vx-showcase-frame"><button className="vx-showcase-photo" onClick={()=>onProduct(hero)} aria-label={'View '+hero.name}><ProductImage key={hero.id} className={`vx-hero-swap vx-hero-${slideDir}`} product={hero} fetchPriority="high"/></button></div>
          <div className="vx-showcase-caption"><div key={hero.id} className="vx-caption-swap"><span className="vx-kicker">Featured piece</span><button onClick={()=>onProduct(hero)}>{hero.name} <ArrowUpRight size={14}/></button></div><div className="vx-carousel-controls"><button aria-label="Previous featured piece" onClick={prevHero}><ChevronLeft size={19}/></button><span>{heroIndex%showcase.length+1}/{showcase.length}</span><button aria-label="Next featured piece" onClick={nextHero}><ChevronRight size={19}/></button></div></div>
        </>:<p>The collection is currently being updated.</p>}
      </div>
      <NavTiles items={right}/>
    </div>
    <button className="vx-down" onClick={onCollection}>Discover the collection <ArrowDown size={15}/></button>
  </section>;
}

function EditorialBanner({products,onBrowse}) {
  const first=products.find(p=>p.id==='VX-1002')||products[0];
  const second=products.find(p=>p.id==='VX-1006')||products[1];
  return <div className="vx-editorial-banner">
    <Reveal direction="left" className="vx-banner-copy"><span className="vx-kicker">The seasonal edit</span><h2>Everyday<br/><em>elegance.</em></h2><p>Botanical prints, rich hues and effortless silhouettes.</p><button className="vx-banner-button" onClick={onBrowse}>Shop the edit <ArrowRight size={17}/></button></Reveal>
    <Reveal direction="right" delay={120} className="vx-banner-photos">{first&&<ProductImage product={first} loading="lazy"/>}{second&&<ProductImage product={second} loading="lazy"/>}</Reveal>
  </div>;
}

function ProductCard({p,saved,toggle,onOpen,index=0}) {
  return <Reveal as="article" className="vx-product" delay={Math.min(index%4,3)*70}>
    <div className="vx-product-visual">
      <button className="vx-product-open" onClick={()=>onOpen(p)} aria-label={'View '+p.name}><ProductImage product={p} loading="lazy"/><span className="vx-quick">Explore piece <ArrowUpRight size={14}/></span></button>
      {!available(p)&&<span className="vx-stock-label">{statusName(p.status)}</span>}
      <button className={'vx-heart '+(saved?'is-saved':'')} aria-label={(saved?'Remove ':'Save ')+p.name} aria-pressed={saved} onClick={()=>toggle(p.id)}><Heart size={19} strokeWidth={1.5} fill={saved?'currentColor':'none'}/></button>
    </div>
    <div className="vx-product-info"><div><button className="vx-product-name" onClick={()=>onOpen(p)}>{p.name}</button><p>{p.category} · Size {p.size||'—'}</p></div><span>{money(p.price)}</span></div>
  </Reveal>;
}

function Collection({products,saved,toggle,onOpen,onlySaved,status,setStatus,search,setSearch,collectionPage}) {
  const [category,setCategory]=useState('All');
  const [size,setSize]=useState('All');
  const [color,setColor]=useState('All');
  const [sort,setSort]=useState('featured');
  const [filtersOpen,setFiltersOpen]=useState(() => window.innerWidth>760);
  const cats=['All',...new Set(products.map(p=>p.category).filter(Boolean))];
  const sizes=['All',...new Set(products.map(p=>p.size).filter(Boolean))];
  const colors=['All',...new Set(products.map(p=>p.color).filter(Boolean))];
  const filtered=useMemo(()=>{
    const q=search.trim().toLowerCase();
    const list=products.filter(p=>(category==='All'||p.category===category)&&(size==='All'||p.size===size)&&(color==='All'||p.color===color)&&(status==='All'||(status==='Vault'?['Coming Soon','Coming Back'].includes(p.status):p.status===status))&&(!onlySaved||saved.includes(p.id))&&(!q||[p.name,p.brand,p.category,p.color,p.id].join(' ').toLowerCase().includes(q)));
    if(sort==='price-asc') list.sort((a,b)=>a.price-b.price);
    if(sort==='price-desc') list.sort((a,b)=>b.price-a.price);
    if(sort==='name') list.sort((a,b)=>a.name.localeCompare(b.name));
    return list;
  },[products,category,size,color,status,onlySaved,saved,search,sort]);
  useEffect(()=>{if(!cats.includes(category))setCategory('All');if(!sizes.includes(size))setSize('All');if(!colors.includes(color))setColor('All');},[products]);
  const reset=()=>{setCategory('All');setSize('All');setColor('All');setStatus('All');setSearch('');setSort('featured');};
  return <section id="collection" className={'vx-collection '+(collectionPage?'vx-collection-page':'')}>
    <div className="vx-collection-inner">
      <div className="vx-collection-heading"><div><p className="vx-kicker">{onlySaved?'Your personal edit':status==='Vault'?'Future releases':'Discover Vixara'}</p><h2>{onlySaved?'Saved pieces':status==='Vault'?'The vault':'The collection'}</h2></div><span>{filtered.length} {filtered.length===1?'piece':'pieces'}</span></div>
      <div className="vx-filters">
        <div className="vx-category-tabs" aria-label="Category">{cats.map(c=><button key={c} onClick={()=>setCategory(c)} className={category===c?'active':''}>{c==='All'?'All pieces':c}</button>)}</div>
        <div className="vx-filter-actions"><label className="vx-search"><Search size={17}/><input aria-label="Search products" placeholder="Search pieces" value={search} onChange={e=>setSearch(e.target.value)}/></label><button className={'vx-filter-toggle '+(filtersOpen?'active':'')} onClick={()=>setFiltersOpen(x=>!x)} aria-expanded={filtersOpen}><SlidersHorizontal size={16}/> Filters</button></div>
      </div>
      <div className={'vx-extra-filters '+(filtersOpen?'opened':'')}>
        <label>Availability<select value={status} onChange={e=>setStatus(e.target.value)}><option value="All">All stock</option><option value="Available">In stock</option><option value="Vault">The vault</option><option>Coming Soon</option><option>Coming Back</option><option>Out of Stock</option></select></label>
        <label>Size<select value={size} onChange={e=>setSize(e.target.value)}>{sizes.map(s=><option key={s}>{s}</option>)}</select></label>
        <label>Color<select value={color} onChange={e=>setColor(e.target.value)}>{colors.map(c=><option key={c}>{c}</option>)}</select></label>
        <label>Sort by<select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="name">Name A–Z</option></select></label>
        <button onClick={reset} className="vx-reset">Clear filters</button>
      </div>
      {filtered.length?<div className={'vx-product-grid '+(filtered.length>=5&&!onlySaved?'vx-editorial-grid':'')}>{filtered.map((p,i)=><ProductCard key={p.id} p={p} index={i} saved={saved.includes(p.id)} toggle={toggle} onOpen={onOpen}/>)}</div>:<div className="vx-empty"><Heart size={28} strokeWidth={1.3}/><h3>{onlySaved?'No saved pieces match':'No pieces found'}</h3><p>{onlySaved?'Use the heart on a product to add it to your wishlist.':'Try a different search or clear your filters.'}</p><button className="vx-banner-button" onClick={reset}>Clear filters</button></div>}
      {!collectionPage&&!onlySaved&&<Link className="vx-all-link" to="/collection">Visit the complete collection <ArrowRight size={16}/></Link>}
    </div>
  </section>;
}

export default function VixaraSite({collectionPage=false}) {
  const {products,source}=useCatalog();
  const [saved,toggle]=useSaved();
  const [selected,setSelected]=useState(null);
  const [tab,setTab]=useState('details');
  const [modal,setModal]=useState(null);
  const [menu,setMenu]=useState(false);
  const [search,setSearch]=useState('');
  const [status,setStatus]=useState('All');
  const [onlySaved,setOnlySaved]=useState(false);
  const location=useLocation();
  const navigate=useNavigate();
  const open=(p,initial='details')=>{setTab(initial);setSelected(p);};
  const browse=(next='All',savedOnly=false,focusSearch=false)=>{
    setMenu(false);
    const params=new URLSearchParams();
    if(next==='Vault') params.set('status','vault');
    else if(next&&next!=='All') params.set('status',next);
    if(savedOnly) params.set('saved','1');
    if(focusSearch) params.set('search','1');
    const qs=params.toString();
    const target='/collection'+(qs?'?'+qs:'');
    if(location.pathname==='/collection'){
      setStatus(next);setOnlySaved(savedOnly);setSearch('');
      navigate(target,{replace:true});
      window.scrollTo({top:0,behavior:'smooth'});
    }else{
      navigate(target);
    }
  };
  useEffect(()=>{
    const q=new URLSearchParams(location.search);
    const st=q.get('status');
    setStatus(st==='vault'?'Vault':st||'All');
    setOnlySaved(q.get('saved')==='1');
    setSearch('');
    setMenu(false);
    window.scrollTo({top:0,behavior:'smooth'});
    if(q.get('search')==='1'){
      setTimeout(()=>document.querySelector('.vx-search input')?.focus({preventScroll:true}),380);
    }
  },[location.pathname,location.search]);
  const openFirst=(mode)=>{const p=products.find(available)||(mode==="studio"?products[0]:null);if(p)open(p,mode);else {setModal('empty');}};
  const links=[['Collection',()=>browse()],['The vault',()=>browse('Vault')],['Private access',()=>setModal('private')]];
  return <div className="vx-root vx-editorial-shell">
    <header className="vx-topbar">
      <div className="vx-header-left"><button className="vx-top-icon vx-menu-toggle" aria-label="Open navigation" aria-expanded={menu} onClick={()=>setMenu(m=>!m)}>{menu?<X size={22}/>:<Menu size={22}/>}</button><nav aria-label="Main navigation">{links.map(([name,fn])=><button key={name} onClick={fn}>{name}</button>)}</nav></div>
      <Link className="vx-wordmark" to="/" aria-label="Vixara home">VIXARA<span>INDIAN WEAR</span></Link>
      <div className="vx-header-right"><button className="vx-top-icon" aria-label="Search collection" onClick={()=>browse('All',false,true)}><Search size={20}/></button><button className="vx-top-icon" aria-label={'Wishlist, '+saved.length+' saved pieces'} onClick={()=>browse('All',true)}><Heart size={20}/>{saved.length>0&&<span className="vx-count">{saved.length}</span>}</button></div>
    </header>
    {menu&&<nav className="vx-mobile-menu" aria-label="Mobile navigation">{links.map(([name,fn])=><button key={name} onClick={()=>{setMenu(false);fn();}}>{name}<ArrowUpRight size={16}/></button>)}<Link to="/" onClick={()=>setMenu(false)}>Home <ArrowUpRight size={16}/></Link></nav>}
    <main key={location.pathname} className="vx-page-transition">
      {!collectionPage&&<><Dashboard products={products} savedCount={saved.length} onCollection={()=>browse()} onVault={()=>browse('Vault')} onSaved={()=>browse('All',true)} onPrivate={()=>setModal('private')} onStudio={()=>openFirst('studio')} onOffer={()=>openFirst('offer')} onProduct={open}/><EditorialMarquee/><MoreDetailsSection products={products}/><MoreThanATrendSection/><EditorialBanner products={products} onBrowse={()=>browse('Available')}/></>}
      {collectionPage&&<><div className="vx-collection-intro"><Link to="/">Home</Link><span>/</span><span>Collection</span></div><Collection products={products} saved={saved} toggle={toggle} onOpen={open} onlySaved={onlySaved} status={status} setStatus={setStatus} search={search} setSearch={setSearch} collectionPage={collectionPage}/></>}
      <section id="private" className="vx-private-strip"><Reveal direction="left"><p className="vx-kicker">Vixara private access</p><h2>Make it <em>personal.</em></h2><p>Leave your contact details to hear about new pieces and availability.</p></Reveal><Reveal direction="right" delay={100}><button className="vx-outline" onClick={()=>setModal('private')}>Request access <ArrowRight size={17}/></button></Reveal></section>
    </main>
    <footer className="vx-footer"><Link className="vx-wordmark" to="/">VIXARA<span>INDIAN WEAR</span></Link><div><Link to="/collection">Collection</Link><button onClick={()=>browse('Vault')}>The vault</button><button onClick={()=>setModal('private')}>Contact</button></div><div className="vx-footer-meta"><span>© {new Date().getFullYear()} Vixara</span><Link to="/admin">Admin</Link></div></footer>
    {(source==='local'||source==='legacy')&&<p className="vx-catalog-note">{source==='local'?'Showing the saved catalog. Live requests require a connected backend.':'Showing the supplied catalog alongside compatible live additions.'}</p>}
    {selected&&<ProductDialog key={selected.id+tab} product={selected} initialTab={tab} saved={saved.includes(selected.id)} toggle={toggle} onClose={()=>setSelected(null)}/>}
    {modal&&<Dialog title={modal==='private'?'Private access':'No products available'} onClose={()=>setModal(null)}><div className="vx-simple-dialog">{modal==='private'?<><p className="vx-kicker">Vixara</p><h2>Private access</h2><p>Have a question or want to hear about upcoming pieces?</p><ContactForm privateAccess/></>:<><h2>No pieces available</h2><p>Please check back when the collection is updated.</p></>}</div></Dialog>}
  </div>;
}
