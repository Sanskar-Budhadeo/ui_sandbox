import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { anythingLLM, llmMutation, LLMDocument, LLMWorkspaceLink, LLMWorkspace } from '@/lib/anythingllm';
import { KnowledgeDraftEditor } from './KnowledgeDraftEditor';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Check, X, RefreshCw, Upload, FileText, Database, Minus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export function AnythingLLMDocuments({clinicId,admin=false}:{clinicId:string;admin?:boolean}){
  const cache=useQueryClient(),[selected,setSelected]=useState(''),[file,setFile]=useState<File|null>(null),[title,setTitle]=useState(''),[busy,setBusy]=useState(false),[notes,setNotes]=useState<Record<string,string>>({}),[batchOpen,setBatchOpen]=useState(false),[reviewed,setReviewed]=useState<string[]>([]);
  const query=useQuery({queryKey:['anythingllm-documents',clinicId],queryFn:()=>anythingLLM<{links:LLMWorkspaceLink[];documents:LLMDocument[];persona?:{bot_name:string|null;persona_tone:string|null;persona_instructions:string|null}}>({action:'clinic',clinic_id:clinicId}),retry:false});
  const links=query.data?.links??[],link=links.find(l=>l.id===selected)??links[0],docs=(query.data?.documents??[]).filter(d=>d.workspace_id===link?.id);
  const detail=useQuery({queryKey:['anythingllm-clinic-workspace',clinicId,link?.slug],queryFn:()=>anythingLLM<{workspace:LLMWorkspace;documents:{id:number;title:string}[];grounding:string}>({action:'workspace',clinic_id:clinicId,slug:link?.slug}),enabled:!!link,retry:false,refetchOnWindowFocus:false});
  const candidates=docs.filter(d=>['pending_review','approved'].includes(d.status));
  const refresh=()=>cache.invalidateQueries({queryKey:['anythingllm-documents',clinicId]});
  async function initialize(){
    if(!window.confirm('Create a new isolated knowledge workspace for this clinic? WhatsApp activation and document indexing remain separate.'))return;
    setBusy(true);try{await llmMutation({action:'initialize',clinic_id:clinicId});await refresh();toast.success('Clinic workspace created');}catch(e){toast.error(e instanceof Error?e.message:'Workspace creation failed');}finally{setBusy(false);}
  }
  async function batch(){
    setBusy(true);let done=0;
    try{for(const d of candidates){
      if(!reviewed.includes(d.id))continue;
      if(d.status==='pending_review')await llmMutation({action:'review',clinic_id:clinicId,document_id:d.id,approved:true,review_note:notes[d.id]??''});
      await llmMutation({action:'index',clinic_id:clinicId,document_id:d.id});done++;
    }setBatchOpen(false);toast.success(`${done} documents indexed`);
    }catch(e){toast.error(`${done} completed. ${e instanceof Error?e.message:'Batch stopped'}`);}finally{setBusy(false);setReviewed([]);await refresh();await detail.refetch();}
  }
  async function upload(){
    if(!link||!file||!title.trim())return;
    setBusy(true);
    try{
      const mime=/\.md$/i.test(file.name)?'text/markdown':/\.txt$/i.test(file.name)?'text/plain':/\.docx$/i.test(file.name)?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':file.type;
      const prepared=await llmMutation<{document:LLMDocument}>({action:'prepare_upload',clinic_id:clinicId,workspace_id:link.id,title:title.trim(),file_name:file.name,mime_type:mime,size_bytes:file.size});
      const signed=await anythingLLM<{path:string;token:string}>({action:'signed_upload',clinic_id:clinicId,document_id:prepared.document.id});
      const {error}=await supabase.storage.from('anythingllm-knowledge').uploadToSignedUrl(signed.path,signed.token,file,{contentType:mime});
      if(error)throw error;
      await llmMutation({action:'complete_upload',clinic_id:clinicId,document_id:prepared.document.id});
      setFile(null);setTitle('');toast.success('Document submitted for review');
    }catch(e){toast.error(e instanceof Error?e.message:'Upload failed');}
    finally{setBusy(false);await refresh();}
  }
  async function documentAction(d:LLMDocument,action:string,approved?:boolean){
    if(action!=='download'&&!window.confirm(action==='review'?`${approved?'Approve':'Reject'} “${d.title}”?`: `${action==='index'?'Index':'Remove from search'} “${d.title}”? The original file will be preserved.`))return;
    setBusy(true);
    try{
      if(action==='download'){
        const {url}=await anythingLLM<{url:string}>({action,clinic_id:clinicId,document_id:d.id});
        const anchor=document.createElement('a');anchor.href=url;anchor.target='_blank';anchor.rel='noreferrer';anchor.click();
      }else{
        await llmMutation({action,clinic_id:clinicId,document_id:d.id,...(action==='review'?{approved,review_note:notes[d.id]??''}:{})});
        toast.success(action==='review'?'Review saved':action==='index'?'Indexing verified':'Removed from workspace search');
      }
    }catch(e){toast.error(e instanceof Error?e.message:'Document action failed');}finally{setBusy(false);await refresh();await detail.refetch();}
  }
  if(query.isPending)return <p className="py-6 text-muted-foreground">Loading clinic documents…</p>;
  if(query.isError)return <div role="alert" className="space-y-3 py-5"><p className="text-destructive">{query.error.message}</p><Button variant="outline" onClick={()=>query.refetch()}><RefreshCw className="mr-2 h-4 w-4"/>Retry</Button></div>;
  if(!links.length)return <div className="space-y-4 py-8"><p className="text-muted-foreground">No AnythingLLM workspace is linked to this clinic.</p><Button onClick={initialize} disabled={busy}>{busy&&<Loader2 className="mr-2 h-4 w-4 animate-spin"/>}Initialize clinic workspace</Button></div>;
  return <div className="space-y-5 min-w-0">
    <div className="flex flex-wrap items-center gap-3"><h2 className="flex-1 text-lg font-semibold">Clinic knowledge documents</h2><Badge variant={link?.enabled?'default':'secondary'}>{link?.enabled?'Clinic access enabled':'Clinic access paused'}</Badge><Button variant="ghost" size="icon" aria-label="Refresh documents" onClick={()=>query.refetch()}><RefreshCw className="h-4 w-4"/></Button></div>
    <div className="max-w-lg space-y-2"><Label>Workspace slug</Label><Select value={link?.id??''} onValueChange={setSelected}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{links.map(l=><SelectItem key={l.id} value={l.id}>{l.slug}</SelectItem>)}</SelectContent></Select></div>
    <section className="space-y-3 border-y border-border py-4">
      {detail.isPending?<p className="text-muted-foreground">Checking workspace…</p>:detail.isError?<div role="alert" className="space-y-2"><p className="text-destructive">{detail.error.message}</p><Button variant="outline" onClick={()=>detail.refetch()}>Retry workspace check</Button></div>:<>
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="break-words font-semibold">{detail.data?.workspace.name}</h3><Badge variant="outline">Connection verified</Badge></div>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">{[['Model',detail.data?.workspace.chatModel??'Instance default'],['Mode',detail.data?.workspace.chatMode??'query'],['Retrieved chunks',detail.data?.workspace.topN??4],['Workspace documents',detail.data?.documents.length??0]].map(([label,value])=><div className="min-w-0" key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words text-sm font-medium">{value}</dd></div>)}</dl>
        <details><summary className="cursor-pointer text-sm font-medium">Reception persona & safety boundaries</summary><div className="mt-2 space-y-3 text-sm text-muted-foreground"><p className="font-medium">{query.data?.persona?.bot_name??'Clinic receptionist'} · {query.data?.persona?.persona_tone??'Default tone'}</p><p className="whitespace-pre-wrap break-words">{query.data?.persona?.persona_instructions??'No custom persona saved.'}</p><p className="whitespace-pre-wrap break-words">{detail.data?.grounding}</p></div></details>
      </>}
    </section>
    {link&&<KnowledgeDraftEditor key={`${clinicId}:${link.id}`} clinicId={clinicId} workspaceId={link.id} disabled={busy||!link.enabled} onSaved={refresh}/>}
    {admin&&candidates.length>0&&<Button variant="outline" disabled={busy||!link?.enabled} onClick={()=>{setReviewed([]);setBatchOpen(true);}}><Check className="mr-2 h-4 w-4"/>Review & index batch ({candidates.length})</Button>}
    <div className="grid gap-3 border-y border-border py-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor={`llm-file-${clinicId}`}>Knowledge file · PDF, DOCX, TXT, MD · 10 MB maximum</Label><Input id={`llm-file-${clinicId}`} type="file" accept=".pdf,.docx,.txt,.md" disabled={busy||!link?.enabled} onChange={e=>{const f=e.target.files?.[0]??null;setFile(f);setTitle(f?.name??'');}}/></div><div className="space-y-2"><Label htmlFor={`llm-title-${clinicId}`}>Document title</Label><Input id={`llm-title-${clinicId}`} value={title} onChange={e=>setTitle(e.target.value)} maxLength={200} disabled={busy}/></div><div className="sm:col-span-2"><Button disabled={busy||!file||!title.trim()||!link?.enabled} onClick={upload}>{busy?<Loader2 className="mr-2 h-4 w-4 animate-spin"/>:<Upload className="mr-2 h-4 w-4"/>}Submit for review</Button></div></div>
    {!docs.length?<p className="py-5 text-muted-foreground">No clinic documents submitted.</p>:<ul className="divide-y divide-border">{docs.map(d=><li key={d.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start"><FileText className="hidden h-5 w-5 shrink-0 text-muted-foreground sm:block"/><div className="min-w-0 flex-1 space-y-1"><p className="break-words font-medium">{d.title}</p><p className="break-words text-xs text-muted-foreground">{d.file_name} · {Math.ceil(d.size_bytes/1024)} KB · {new Date(d.created_at).toLocaleDateString()}</p><Badge variant="secondary" className={d.status==='indexed'?'text-primary':d.status==='rejected'?'text-destructive':''}>{d.status.replace(/_/g,' ')}</Badge>{d.review_note&&<p className="break-words text-sm text-muted-foreground">{d.review_note}</p>}{admin&&['pending_review','approved','rejected'].includes(d.status)&&<Input className="mt-2 max-w-md" aria-label={`Review note for ${d.title}`} placeholder="Review note" maxLength={1000} value={notes[d.id]??''} onChange={e=>setNotes(n=>({...n,[d.id]:e.target.value}))}/>}</div><div className="flex shrink-0 flex-wrap gap-1">
      <Button variant="outline" size="icon" title="Download original" aria-label={`Download ${d.title}`} disabled={busy||d.status==='pending_upload'} onClick={()=>documentAction(d,'download')}><Download className="h-4 w-4"/></Button>
      {admin&&['pending_review','approved','rejected'].includes(d.status)&&<><Button variant="outline" size="icon" title="Approve" aria-label={`Approve ${d.title}`} disabled={busy} onClick={()=>documentAction(d,'review',true)}><Check className="h-4 w-4"/></Button><Button variant="outline" size="icon" title="Reject" aria-label={`Reject ${d.title}`} disabled={busy} onClick={()=>documentAction(d,'review',false)}><X className="h-4 w-4"/></Button></>}
      {admin&&d.status==='approved'&&<Button variant="outline" size="icon" title="Index approved document" aria-label={`Index ${d.title}`} disabled={busy||!link?.enabled} onClick={()=>documentAction(d,'index')}><Database className="h-4 w-4"/></Button>}
      {admin&&d.status==='indexed'&&<Button variant="outline" size="icon" title="Remove from workspace search" aria-label={`Remove ${d.title} from search`} disabled={busy} onClick={()=>documentAction(d,'unindex')}><Minus className="h-4 w-4"/></Button>}
    </div></li>)}</ul>}
    <Dialog open={batchOpen} onOpenChange={open=>{if(!busy)setBatchOpen(open);}}><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Review clinic documents</DialogTitle></DialogHeader><ul className="space-y-3">{candidates.map(d=><li key={d.id} className="flex items-start gap-3"><Checkbox aria-label={`Reviewed ${d.title}`} checked={reviewed.includes(d.id)} disabled={busy} onCheckedChange={checked=>setReviewed(ids=>checked===true?[...ids,d.id]:ids.filter(id=>id!==d.id))}/><span className="min-w-0 flex-1 break-words text-sm">{d.title}</span><Button variant="outline" size="icon" aria-label={`Download for review ${d.title}`} disabled={busy} onClick={()=>documentAction(d,'download')}><Download className="h-4 w-4"/></Button></li>)}</ul><Button disabled={busy||reviewed.length===0||!link?.enabled} onClick={batch}>{busy?<Loader2 className="mr-2 h-4 w-4 animate-spin"/>:<Database className="mr-2 h-4 w-4"/>}Approve & index reviewed ({reviewed.length})</Button></DialogContent></Dialog>
  </div>;
}