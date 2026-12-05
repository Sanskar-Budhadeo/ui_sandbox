import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
export interface LLMWorkspace { id: number; slug: string; name: string; openAiTemp?: number | null; openAiHistory?: number | null; openAiPrompt?: string | null; similarityThreshold?: number; topN?: number; chatMode?: 'chat'|'query'; chatProvider?: string|null; chatModel?: string|null; agentProvider?: string|null; agentModel?: string|null; queryRefusalResponse?: string|null; vectorSearchMode?: 'default'|'accuracy'; }
export interface LLMWorkspaceLink { id:string; clinic_id:string; remote_id:number; slug:string; enabled:boolean; }
export interface LLMDocument { id:string; workspace_id:string; clinic_id:string; title:string; file_name:string; mime_type:string; size_bytes:number; status:string; review_note:string|null; created_at:string; }
export interface LLMOperation { id:string; clinic_id:string|null; action:string; status:string; error:string|null; created_at:string; }
export interface LLMInventory { workspaces:LLMWorkspace[]; links:LLMWorkspaceLink[]; clinics:{id:string;clinic_name:string}[]; pending_workspace_ids?:string[]; system:Record<string,unknown>; system_revision:string; }
export async function anythingLLM<T>(body:Record<string,unknown>):Promise<T> {
  const {data,error}=await supabase.functions.invoke('anythingllm-hub',{body});
  if(error){
    let message=error.message;
    if(error instanceof FunctionsHttpError){const text=await error.context.text();try{const parsed=JSON.parse(text);message=parsed.error||message;if(parsed.uncertain)message+=' This change needs review in Operations; it was not repeated.';}catch{message=text||message;}}
    throw new Error(message);
  }
  if(data?.error)throw new Error(data.error);
  return data as T;
}
export const llmMutation = <T>(body:Record<string,unknown>) => anythingLLM<T>({...body,request_id:crypto.randomUUID(),confirm:true});