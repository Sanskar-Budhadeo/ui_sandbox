import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { AnythingLLMDocuments } from '@/components/clinic/AnythingLLMDocuments';
const api=vi.hoisted(()=>({mutate:vi.fn(),read:vi.fn()}));
vi.mock('@/lib/anythingllm',()=>({llmMutation:api.mutate,anythingLLM:api.read}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{storage:{from:vi.fn()}}}));
vi.mock('sonner',()=>({toast:{success:vi.fn(),error:vi.fn()}}));
afterEach(()=>{cleanup();vi.resetAllMocks();});
function start(){
  const documents=['doc-a','doc-b'].map(id=>({id,workspace_id:'workspace-a',clinic_id:'clinic-a',title:id,file_name:`${id}.md`,status:'pending_review',size_bytes:50,created_at:'2026-11-23T05:00:00Z'}));
  api.read.mockImplementation(async(body:{action:string})=>body.action==='clinic'?{links:[{id:'workspace-a',clinic_id:'clinic-a',slug:'clinic-workspace',enabled:true}],documents}:{workspace:{name:'Own clinic',slug:'clinic-workspace',topN:4,chatMode:'query'},documents:[],grounding:'Clinic safety'});
  const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
  render(<QueryClientProvider client={client}><AnythingLLMDocuments clinicId="clinic-a" admin/></QueryClientProvider>);
}
it('batch approves and indexes only documents explicitly reviewed',async()=>{
  api.mutate.mockResolvedValue({});start();
  fireEvent.click(await screen.findByRole('button',{name:'Review & index batch (2)'}));
  fireEvent.click(screen.getByRole('checkbox',{name:'Reviewed doc-a'}));
  fireEvent.click(screen.getByRole('button',{name:'Approve & index reviewed (1)'}));
  await waitFor(()=>expect(api.mutate).toHaveBeenCalledTimes(2));
  expect(api.mutate.mock.calls.map(([body])=>[body.action,body.clinic_id,body.document_id])).toEqual([['review','clinic-a','doc-a'],['index','clinic-a','doc-a']]);
});
it('batch stops on an uncertain indexing failure without repeating or processing the next file',async()=>{
  api.mutate.mockImplementation(async(body:{action:string})=>{if(body.action==='index')throw new Error('Uncertain write');return {};});start();
  fireEvent.click(await screen.findByRole('button',{name:'Review & index batch (2)'}));
  fireEvent.click(screen.getByRole('checkbox',{name:'Reviewed doc-a'}));fireEvent.click(screen.getByRole('checkbox',{name:'Reviewed doc-b'}));
  fireEvent.click(screen.getByRole('button',{name:'Approve & index reviewed (2)'}));
  await waitFor(()=>expect(screen.getByRole('button',{name:'Approve & index reviewed (0)'})).toBeDisabled());
  expect(api.mutate.mock.calls.map(([body])=>[body.action,body.document_id])).toEqual([['review','doc-a'],['index','doc-a']]);
});