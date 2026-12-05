import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { KnowledgeDraftEditor } from '@/components/clinic/KnowledgeDraftEditor';

const api=vi.hoisted(()=>({mutate:vi.fn(),read:vi.fn(),upload:vi.fn()}));
vi.mock('@/lib/anythingllm',()=>({llmMutation:api.mutate,anythingLLM:api.read}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{storage:{from:()=>({uploadToSignedUrl:api.upload})}}}));
vi.mock('sonner',()=>({toast:{success:vi.fn(),error:vi.fn()}}));
afterEach(()=>{cleanup();vi.resetAllMocks();});

it('generates clinic-scoped drafts and submits edited content for review without indexing',async()=>{
  api.mutate.mockImplementation(async(body:{action:string})=>body.action==='generate_knowledge'?{drafts:[{title:'Clinic guide',file_name:'Guide.md',content:'Clinic opens at 11:00 IST'}]}:body.action==='prepare_upload'?{document:{id:'doc-1'}}:{completed:true});
  api.read.mockResolvedValue({path:'clinic-a/workspace-a/doc-1',token:'test-upload'});
  api.upload.mockResolvedValue({error:null});const saved=vi.fn().mockResolvedValue(undefined);
  render(<KnowledgeDraftEditor clinicId="clinic-a" workspaceId="workspace-a" disabled={false} onSaved={saved}/>);
  fireEvent.click(screen.getByRole('button',{name:'Generate knowledge with AI'}));
  await screen.findByLabelText('Guide.md');
  expect(api.mutate).toHaveBeenCalledWith({action:'generate_knowledge',clinic_id:'clinic-a',workspace_id:'workspace-a'});
  fireEvent.change(screen.getByLabelText('Guide.md'),{target:{value:'Reviewed: clinic opens at 11:00 IST'}});
  fireEvent.click(screen.getByRole('button',{name:'Submit draft for review'}));
  await waitFor(()=>expect(saved).toHaveBeenCalledOnce());
  expect(api.mutate).toHaveBeenCalledWith(expect.objectContaining({action:'prepare_upload',clinic_id:'clinic-a',workspace_id:'workspace-a',size_bytes:35}));
  expect(api.upload.mock.calls[0][2].size).toBe(35);
  expect(api.mutate).toHaveBeenCalledWith({action:'complete_upload',clinic_id:'clinic-a',document_id:'doc-1'});
  expect(api.mutate.mock.calls.some(([body])=>['review','index'].includes(body.action))).toBe(false);
  expect(screen.getByRole('button',{name:'Submitted for review'})).toBeDisabled();
});

it('paused workspace cannot start AI generation',()=>{
  render(<KnowledgeDraftEditor clinicId="clinic-a" workspaceId="workspace-a" disabled onSaved={vi.fn()}/>);
  fireEvent.click(screen.getByRole('button',{name:'Generate knowledge with AI'}));expect(api.mutate).not.toHaveBeenCalled();
});

it('failed AI generation does not upload or index anything',async()=>{
  api.mutate.mockRejectedValue(new Error('AI unavailable'));
  render(<KnowledgeDraftEditor clinicId="clinic-a" workspaceId="workspace-a" disabled={false} onSaved={vi.fn()}/>);
  fireEvent.click(screen.getByRole('button',{name:'Generate knowledge with AI'}));
  await waitFor(()=>expect(screen.getByRole('button',{name:'Generate knowledge with AI'})).not.toBeDisabled());
  expect(api.upload).not.toHaveBeenCalled();expect(api.mutate).toHaveBeenCalledOnce();
});