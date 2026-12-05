import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { useAuth } from '@/contexts/AuthContext';
import { useEffect, useState } from 'react';
import { MessageCircle, Loader2, Save, RefreshCw, CheckCircle2, XCircle, Stethoscope } from 'lucide-react';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { whatsappPhone } from '@/lib/whatsappPhone';
type Account = { enabled: boolean; bot_enabled: boolean; credits: number; monthly_quota: number; instance_id: string|null; paused_reason: string|null;
  registration_mode: 'form'|'questions'|'hybrid'; default_branch_id: string|null; welcome_message: string; photo_analysis_enabled: boolean;
  max_photos_per_consult: number; require_upcoming_appointment: boolean; voice_enabled: boolean; auto_confirmations: boolean; auto_reminders: boolean; lab_ready_notifications: boolean; default_language?: string; welcome_options?: string[]; followups_enabled?: boolean };
const defaults: Account = { enabled:false,bot_enabled:false,credits:0,monthly_quota:500,instance_id:null,paused_reason:null,registration_mode:'form',default_branch_id:null,welcome_message:'Welcome. How can our clinic help you?',photo_analysis_enabled:false,max_photos_per_consult:2,require_upcoming_appointment:true,voice_enabled:false,auto_confirmations:false,auto_reminders:false,lab_ready_notifications:false,default_language:'en' };
export function ClinicWhatsAppBotPanel({clinicId,clinicMode=false}:{clinicId:string;clinicMode?:boolean}) {
  const { session, loading: authLoading } = useAuth();
  const [loadError,setLoadError]=useState<string|null>(null),[reload,setReload]=useState(0);
  const [account,setAccount]=useState<Account>(defaults),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
  const [credits,setCredits]=useState('0'),[reference,setReference]=useState(''),[requestId,setRequestId]=useState(()=>crypto.randomUUID());
  const [branches,setBranches]=useState<{id:string;branch_name:string}[]>([]);
  const [instances,setInstances]=useState<{instance_id:string;connected_phone:string|null;connection_status:string}[]>([]);
  const invoke=async(body:Record<string,unknown>)=>{
    const {data,error}=await invokeWhatsApp('clinic-whatsapp-bot',{body:{...body,clinic_id:clinicId}});
    if(error) {
      let message=error.message;
      if(error instanceof FunctionsHttpError){const raw=await error.context.text();try{message=JSON.parse(raw).error||raw;}catch{message=raw;}}
      throw new Error(message);
    }
    if(data?.error) throw new Error(data.error);
    return data;
  };
  useEffect(()=>{let active=true;setLoading(true);setLoadError(null);setAccount(defaults);setInstances([]);if(authLoading || !session?.access_token)return;invoke({action:'account'}).then(data=>{if(active){const connected=data.instances??[];setInstances(connected);setAccount({...defaults,...data.account,instance_id:connected.find((i:any)=>i.instance_id===data.account?.instance_id)?.instance_id??connected[0]?.instance_id??null});setBranches(data.branches??[]);}}).catch(e=>{if(active){setLoadError(e.message);toast.error(e.message);}}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[clinicId,authLoading,session?.access_token,reload]);
  const save=async()=>{
    if(!Number.isInteger(Number(credits)) || Number(credits)<0 || Number(credits)>100000) return toast.error('Enter a valid credit amount');
    if(Number(credits)>0 && reference.trim().length<3) return toast.error('Payment reference required for credit allocation');
    setSaving(true);
    try{
      if(!clinicMode) await invoke({action:'configure',enabled:account.enabled,monthly_quota:account.monthly_quota,add_credits:Number(credits),payment_reference:reference,reference_id:requestId,instance_id:account.instance_id||null});
      const data=await invoke({action:'settings',settings:{bot_enabled:account.bot_enabled,registration_mode:account.registration_mode,default_branch_id:account.default_branch_id,welcome_message:account.welcome_message,photo_analysis_enabled:account.photo_analysis_enabled,max_photos_per_consult:account.max_photos_per_consult,require_upcoming_appointment:account.require_upcoming_appointment,voice_enabled:account.voice_enabled,auto_confirmations:account.auto_confirmations,auto_reminders:account.auto_reminders,lab_ready_notifications:account.lab_ready_notifications,default_language:account.default_language??'en',welcome_options:(account.welcome_options??[]).filter(Boolean).length?(account.welcome_options??[]).filter(Boolean):undefined,followups_enabled:account.followups_enabled??false}});
      setAccount(data.account??defaults);setCredits('0');setReference('');setRequestId(crypto.randomUUID());toast.success('WhatsApp bot settings saved');
    }catch(e){toast.error(e instanceof Error?e.message:'Could not save settings');}finally{setSaving(false);}
  };
  const [repairing,setRepairing]=useState(false),[checking,setChecking]=useState(false);
  type Diag={phone_authorized:boolean;state:string|null;webhook_url_ok:boolean;webhook_url_set:boolean;token_matches:boolean;token_set:boolean;incoming_enabled:boolean;settings_readable:boolean;last_received_at:string|null;healthy:boolean};
  const [diag,setDiag]=useState<Diag|null>(null);
  const partner=async(action:string,extra:Record<string,unknown>={})=>{const {data,error}=await invokeWhatsApp('green-api-partner-manager',{body:{action,clinic_id:clinicId,instance_id:account.instance_id||undefined,...extra}});if(error){let m=error.message;if(error instanceof FunctionsHttpError){try{m=JSON.parse(await error.context.text()).error||m;}catch{/* keep */}}throw new Error(m);}if(data?.error)throw new Error(data.error);return data;};
  const checkConnection=async()=>{setChecking(true);try{setDiag(await partner('diagnose_webhook'));}catch(e){toast.error(e instanceof Error?e.message:'Could not check connection');}finally{setChecking(false);}};
  const repairWebhook=async()=>{setRepairing(true);try{await partner('repair_webhook');toast.success('Webhook connected. Send "Hi" to test the bot.');await checkConnection();}catch(e){toast.error(e instanceof Error?e.message:'Could not connect webhook');}finally{setRepairing(false);}};
  const [testPhone,setTestPhone]=useState(''),[testText,setTestText]=useState('Test message from Medikno'),[sending,setSending]=useState(false);
  type Ev={id:string;type_webhook:string;chat_phone:string|null;text_content:string|null;bot_outcome:string|null;created_at:string};
  const [events,setEvents]=useState<Ev[]>([]),[lastAt,setLastAt]=useState<string|null>(null);
  const loadEvents=async()=>{try{const d=await partner('recent_inbound');setEvents(d.events??[]);setLastAt(d.last_received_at??null);}catch{/* shown via check connection */}};
  useEffect(()=>{if(!instances.length || authLoading || !session?.access_token)return;void loadEvents();const t=setInterval(()=>void loadEvents(),10000);return()=>clearInterval(t);},[instances.length,account.instance_id,clinicId,authLoading,session?.access_token]);
  const [simulating,setSimulating]=useState(false);
  const simulateHi=async()=>{const phone=testPhone.replace(/[\s-]/g,'');if(!/^\+?\d{8,15}$/.test(phone))return toast.error('Enter the phone with country code, e.g. +919876543210');setSimulating(true);try{await partner('simulate_inbound',{test_phone:phone,test_text:'Hi'});toast.success('Test "Hi" passed through the bot. The reply should arrive on that phone.');await loadEvents();}catch(e){toast.error(e instanceof Error?e.message:'Simulation failed');}finally{setSimulating(false);}};
  const sendTest=async()=>{const phone=testPhone.replace(/[\s-]/g,'');if(!/^\+?\d{8,15}$/.test(phone))return toast.error('Enter the phone with country code, e.g. +919876543210');setSending(true);try{await partner('send_test_message',{test_phone:phone,test_text:testText});toast.success('Test message sent');}catch(e){toast.error(e instanceof Error?e.message:'Could not send');}finally{setSending(false);}};
  const ago=(iso:string|null)=>{if(!iso)return 'Never';const m=Math.round((Date.now()-new Date(iso).getTime())/60000);return m<1?'Just now':m<60?`${m} min ago`:m<1440?`${Math.round(m/60)} h ago`:new Date(iso).toLocaleString('en-IN');};
  const Row=({ok,label}:{ok:boolean;label:string})=><li className="flex items-center gap-2 text-body-sm">{ok?<CheckCircle2 className="h-4 w-4 text-scoring-excellent"/>:<XCircle className="h-4 w-4 text-destructive"/>}{label}</li>;
  if(loadError)return <div role="alert" className="space-y-3 py-6"><p className="break-words text-destructive">{loadError}</p><Button variant="outline" onClick={()=>setReload(n=>n+1)}>Retry settings</Button></div>;
  if(loading)return <div className="flex items-center gap-2 py-6 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin"/>Loading WhatsApp bot…</div>;
  return <section className="space-y-4 border-y border-border py-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-heading-sm"><MessageCircle className="h-5 w-5 text-primary"/>WhatsApp customer care</h2><Badge variant={account.enabled?'secondary':'outline'}>{account.enabled?'Add-on enabled':'Disabled'}</Badge></div>
    <div className="flex flex-wrap items-center gap-6"><Label className="flex items-center gap-3">Super Admin add-on<Switch disabled={clinicMode} checked={account.enabled} onCheckedChange={enabled=>setAccount({...account,enabled})}/></Label><Label className="flex items-center gap-3">Automatic replies<Switch checked={account.bot_enabled} onCheckedChange={bot_enabled=>setAccount({...account,bot_enabled})}/></Label><span className="rounded-full border border-border bg-muted px-3 py-1 text-body-sm font-medium">Current balance: {account.credits.toLocaleString('en-IN')} credits</span>{instances.length>0&&<Button size="sm" variant="outline" onClick={()=>void checkConnection()} disabled={checking}>{checking?<Loader2 className="mr-2 h-4 w-4 animate-spin"/>:<Stethoscope className="mr-2 h-4 w-4"/>}Check connection</Button>}{instances.length>0&&<Button size="sm" variant="outline" onClick={()=>void repairWebhook()} disabled={repairing}>{repairing?<Loader2 className="mr-2 h-4 w-4 animate-spin"/>:<RefreshCw className="mr-2 h-4 w-4"/>}Connect / repair webhook</Button>}</div>
    {diag&&<div className="rounded-2xl border border-border bg-muted p-4 space-y-3">
      <p className="text-body-sm font-medium">{diag.healthy?'Connection looks good. Send "Hi" to test.':'Something needs fixing before the bot can reply.'}</p>
      {!diag.settings_readable&&<p className="text-body-sm text-destructive">Green API did not return this number's settings.</p>}
      <ul className="grid gap-1 sm:grid-cols-2">
        <Row ok={diag.phone_authorized} label={`Phone: ${diag.state??'unknown'}`}/>
        <Row ok={diag.webhook_url_ok} label={diag.webhook_url_ok?'Message delivery address: correct':diag.webhook_url_set?'Message delivery address: wrong':'Message delivery address: missing'}/>
        <Row ok={diag.token_matches} label={diag.token_matches?'Security token: correct':diag.token_set?'Security token: wrong':'Security token: missing'}/>
        <Row ok={diag.incoming_enabled} label={`Incoming messages: ${diag.incoming_enabled?'on':'off'}`}/>
      </ul>
      <p className="text-body-xs text-muted-foreground">Last message received from WhatsApp: {ago(diag.last_received_at)}</p>
      {!diag.healthy&&diag.phone_authorized&&<Button size="sm" onClick={()=>void repairWebhook()} disabled={repairing}>{repairing&&<Loader2 className="mr-2 h-4 w-4 animate-spin"/>}Fix now</Button>}
      {!diag.phone_authorized&&<p className="text-body-sm">Scan the QR code again in Settings → Communications → WhatsApp.</p>}
    </div>}
    {instances.length>0&&<div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-border p-4 space-y-3">
        <h3 className="text-body-md font-medium">Send a test message</h3>
        <p className="text-body-xs text-muted-foreground">Sends from the clinic's WhatsApp number. Uses no bot credits.</p>
        <Input placeholder="+919876543210" value={testPhone} onChange={e=>setTestPhone(e.target.value)}/>
        <Input maxLength={500} value={testText} onChange={e=>setTestText(e.target.value)}/>
        <Button size="sm" onClick={()=>void sendTest()} disabled={sending||!testText.trim()}>{sending&&<Loader2 className="mr-2 h-4 w-4 animate-spin"/>}Send test</Button>
        <Button size="sm" variant="outline" onClick={()=>void simulateHi()} disabled={simulating}>{simulating&&<Loader2 className="mr-2 h-4 w-4 animate-spin"/>}Simulate "Hi" to bot</Button>
      </div>
      <div className="rounded-2xl border border-border p-4 space-y-2">
        <div className="flex items-center justify-between"><h3 className="text-body-md font-medium">Received messages</h3><span className="text-body-xs text-muted-foreground">Last: {ago(lastAt)}</span></div>
        {events.length===0?<p className="text-body-sm text-muted-foreground">Nothing received yet. Send "Hi" to this number from another phone. If nothing appears within a minute, press Check connection.</p>:
        <ul className="max-h-64 space-y-2 overflow-y-auto">{events.map(e=><li key={e.id} className="rounded-md bg-muted px-3 py-2 text-body-sm"><div className="flex justify-between gap-2 text-body-xs text-muted-foreground"><span>{e.chat_phone?`+${e.chat_phone}`:e.type_webhook}</span><span>{ago(e.created_at)}</span></div>{e.text_content&&<p>{e.text_content}</p>}{e.bot_outcome&&<p className={`text-body-xs ${e.bot_outcome.startsWith('accepted')?'text-scoring-excellent':'text-destructive'}`}>{e.bot_outcome}</p>}</li>)}</ul>}
      </div>
    </div>}
    <Label className="flex items-center gap-3">Fallback reply language (bot auto-detects the patient's language)
      <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={account.default_language??'en'} onChange={e=>setAccount({...account,default_language:e.target.value})}>
        {[['en','English'],['hi','Hindi'],['mr','Marathi'],['gu','Gujarati'],['ta','Tamil'],['te','Telugu'],['kn','Kannada'],['bn','Bengali'],['ml','Malayalam'],['pa','Punjabi']].map(([v,l])=><option key={v} value={v}>{l}</option>)}
      </select></Label>
    <div className="flex flex-wrap items-center gap-6">{([['photo_analysis_enabled','Pre-visit photo review'],['auto_confirmations','Booking confirmations'],['auto_reminders','Reminders 24h before'],['lab_ready_notifications','Lab report ready notices']] as const).map(([k,l])=><Label key={k} className="flex items-center gap-3">{l}<Switch checked={!!account[k]} onCheckedChange={v=>setAccount({...account,[k]:v})}/></Label>)}</div>
    {account.paused_reason && <p role="alert" className="text-destructive">{account.paused_reason}</p>}
    <div className="grid gap-4 md:grid-cols-3">
      <div className="space-y-2"><Label htmlFor="bot-instance">Clinic WhatsApp instance</Label>{instances.length?<select id="bot-instance" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-body-sm" value={account.instance_id??''} onChange={e=>setAccount(a=>({...a,instance_id:e.target.value}))}>{instances.map(i=><option key={i.instance_id} value={i.instance_id}>{`${i.instance_id} · ${whatsappPhone(i.connected_phone)||'not paired'} · ${i.connection_status}`}</option>)}</select>:<Input id="bot-instance" readOnly value={loading?'Loading…':'No active clinic instance'}/>}</div>
      <div className="space-y-2"><Label htmlFor="bot-quota">Monthly allocation target</Label><Input disabled={clinicMode} id="bot-quota" type="number" min={0} max={100000} value={account.monthly_quota} onChange={e=>setAccount({...account,monthly_quota:Number(e.target.value)})}/></div>
      <div className="space-y-2"><Label>Default branch</Label><Select value={account.default_branch_id??'none'} onValueChange={v=>setAccount({...account,default_branch_id:v==='none'?null:v})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="none">Ask patient</SelectItem>{branches.map(b=><SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>)}</SelectContent></Select></div>
      {!clinicMode&&<div className="space-y-2"><Label htmlFor="bot-credits">Top-up amount (added to balance)</Label><Input id="bot-credits" type="number" min={0} max={100000} value={credits} onChange={e=>setCredits(e.target.value)}/><p className="text-body-xs text-muted-foreground">Resets to 0 after each top-up is saved.</p></div>}
      {!clinicMode&&<div className="space-y-2"><Label htmlFor="bot-payment">Payment reference</Label><Input id="bot-payment" value={reference} onChange={e=>setReference(e.target.value)}/></div>}
      <div className="space-y-2"><Label>Registration</Label><Select value={account.registration_mode} onValueChange={v=>setAccount({...account,registration_mode:v as Account['registration_mode']})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="form">Form link</SelectItem><SelectItem value="questions">Questions</SelectItem><SelectItem value="hybrid">Questions + form</SelectItem></SelectContent></Select></div>
      <div className="space-y-2 md:col-span-2"><Label htmlFor="bot-welcome">Welcome message</Label><Input id="bot-welcome" maxLength={1000} value={account.welcome_message} onChange={e=>setAccount({...account,welcome_message:e.target.value})}/></div>
      <div className="space-y-2 md:col-span-3"><Label htmlFor="bot-options">Welcome menu options (one per line, shown numbered)</Label><textarea id="bot-options" rows={5} className="w-full rounded-md border border-input bg-background p-2 text-sm" value={(account.welcome_options??['Book an Appointment','Treatment Inquiry','Skin Consultation','Hair Consultation','Other Queries']).join('\n')} onChange={e=>setAccount({...account,welcome_options:e.target.value.split('\n').map(x=>x.slice(0,60))})}/></div>
      <Label className="flex items-center gap-3 md:col-span-3">Send treatment-based 7-day follow-ups<Switch checked={!!account.followups_enabled} onCheckedChange={v=>setAccount({...account,followups_enabled:v})}/></Label>
      <div className="space-y-2"><Label htmlFor="bot-photo-limit">Photo reports per consultation</Label><Input id="bot-photo-limit" type="number" min={1} max={20} value={account.max_photos_per_consult} onChange={e=>setAccount({...account,max_photos_per_consult:Number(e.target.value)})}/></div>
    </div>
    <div className="flex justify-end"><Button onClick={()=>void save()} disabled={saving}>{saving?<RefreshCw className="mr-2 h-4 w-4 animate-spin"/>:<Save className="mr-2 h-4 w-4"/>}Save settings</Button></div>
  </section>;
}