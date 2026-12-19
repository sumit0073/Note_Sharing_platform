import { describe, expect, it, vi, beforeEach } from "vitest";
import { dashboardForRole, canModerate, canSubmitRevision, isAdmin } from "@/lib/permissions";
import { canReadNoteMetadata } from "@/lib/note-access";
const mock = vi.hoisted(()=>({auth:vi.fn(),findUnique:vi.fn(),findNote:vi.fn(),updateMany:vi.fn(),verify:vi.fn(),user:vi.fn()}));
vi.mock("@/auth",()=>({auth:mock.auth}));
vi.mock("@/lib/db",()=>({prisma:{user:{findUnique:mock.findUnique},note:{findUnique:mock.findNote,updateMany:mock.updateMany}}}));
vi.mock("@/lib/storage",()=>({verifyStoredObject:mock.verify}));
import { requireAdminUser, requireModeratorUser } from "@/lib/session";
import { PATCH as review } from "@/app/api/admin/notes/route";
const patch=(body:object)=>review(new Request("https://example.invalid/api/admin/notes",{method:"PATCH",body:JSON.stringify(body)}));
describe("four-role authorization",()=>{
 beforeEach(()=>{vi.resetAllMocks();mock.auth.mockResolvedValue({user:{id:"reviewer",role:"ADMIN"}});mock.findUnique.mockResolvedValue({id:"reviewer",role:"ASSISTANT_ADMIN",status:"ACTIVE"});mock.findNote.mockResolvedValue({id:"doc",uploaderId:"author",status:"PENDING",revisionOfId:"original",fileUrl:"doc/file.pdf",uploadPending:false,verifiedAt:null,updatedAt:new Date(0)});mock.verify.mockResolvedValue({size:12});mock.updateMany.mockResolvedValue({count:1});});
 it.each([
 ["STUDENT","/dashboard",false,false,false],["TEACHER","/teacher",false,true,false],["ASSISTANT_ADMIN","/assistant-admin",true,true,false],["ADMIN","/admin",true,true,true]
 ])("maps %s permissions and home",async(role,home,moderate,revise,admin)=>{
 expect(dashboardForRole(role)).toBe(home);expect(canModerate(role)).toBe(moderate);expect(canSubmitRevision(role)).toBe(revise);expect(isAdmin(role)).toBe(admin);mock.findUnique.mockResolvedValue({id:"reviewer",role,status:"ACTIVE"});expect((await requireModeratorUser()).ok).toBe(moderate);expect((await requireAdminUser()).ok).toBe(admin);
 });
 it("prevents a teacher with stale admin JWT from approving a document",async()=>{mock.findUnique.mockResolvedValue({id:"reviewer",role:"TEACHER",status:"ACTIVE"});expect((await patch({id:"doc",verify:true})).status).toBe(403);expect(mock.findNote).not.toHaveBeenCalled();});
 it("approves a completed revision without overwriting original",async()=>{expect((await patch({id:"doc",verify:true})).status).toBe(200);expect(mock.updateMany).toHaveBeenCalledWith(expect.objectContaining({where:expect.objectContaining({id:"doc",uploadPending:false,revisionOf:{is:{status:"PUBLISHED"}}}),data:expect.objectContaining({status:"PUBLISHED",verifiedById:"reviewer",verifiedAt:expect.any(Date)})}));});
 it("cannot publish revision without verification",async()=>{expect((await patch({id:"doc",status:"PUBLISHED"})).status).toBe(409);expect(mock.updateMany).not.toHaveBeenCalled();});
 it("cannot verify unfinished or missing file",async()=>{mock.findNote.mockResolvedValueOnce({id:"doc",status:"PENDING",uploadPending:true});expect((await patch({id:"doc",verify:true})).status).toBe(409);mock.verify.mockResolvedValueOnce(null);expect((await patch({id:"doc",verify:true})).status).toBe(409);expect(mock.updateMany).not.toHaveBeenCalled();});
 it("allows moderator access to pending metadata, not unrelated students",()=>{const args={status:"PENDING",uploaderId:"author",viewerId:"reviewer"};expect(canReadNoteMetadata({...args,viewerRole:"ASSISTANT_ADMIN"})).toBe(true);expect(canReadNoteMetadata({...args,viewerRole:"STUDENT"})).toBe(false);});
 it("rejects self-verification by assistant admin",async()=>{mock.findNote.mockResolvedValueOnce({id:"doc",uploaderId:"reviewer",status:"PUBLISHED",fileUrl:"doc/file.pdf",uploadPending:false,verifiedAt:null});expect((await patch({id:"doc",verify:true})).status).toBe(403);expect(mock.updateMany).not.toHaveBeenCalled();});
});
