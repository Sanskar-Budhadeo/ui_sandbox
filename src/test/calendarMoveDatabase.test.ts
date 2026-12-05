// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
let db: PGlite;
const clinic='00000000-0000-4000-8000-000000000001',doctor='00000000-0000-4000-8000-000000000002',id='00000000-0000-4000-8000-000000000003',other='00000000-0000-4000-8000-000000000004';
beforeAll(async()=>{
 db=new PGlite(); await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth; CREATE SCHEMA medikno_private;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('app.actor',true),'')::uuid$$;
 CREATE FUNCTION is_clinic_admin(uuid,uuid) RETURNS boolean LANGUAGE sql AS $$SELECT $1='${doctor}'::uuid AND $2='${clinic}'::uuid$$;
 CREATE FUNCTION is_staff_in_clinic(uuid,uuid) RETURNS boolean LANGUAGE sql AS $$SELECT false$$;
 CREATE FUNCTION doctor_in_clinic(uuid,uuid) RETURNS boolean LANGUAGE sql AS $$SELECT false$$;
 CREATE FUNCTION can_manage_appointment_row(uuid) RETURNS boolean LANGUAGE sql AS $$SELECT true$$;
 CREATE TABLE appointments(id uuid,clinic_id uuid,appointment_date timestamptz,duration_minutes int,doctor_id uuid,resource_id uuid,deleted_at timestamptz,is_locked bool,status text,checked_in_at timestamptz,service_started_at timestamptz,scan_session_id uuid,procedure_session_id uuid,plan_session_id uuid,branch_id uuid);
 CREATE TABLE doctor_profiles(id uuid,user_id uuid,clinic_id uuid);
 CREATE TABLE doctor_branch_schedules(clinic_id uuid,doctor_id uuid,is_active bool,branch_id uuid,day_of_week int,effective_from date,effective_until date,start_time time,end_time time);
 CREATE TABLE clinic_resources(id uuid,clinic_id uuid,deleted_at timestamptz,is_active bool,is_available bool,branch_id uuid);
 CREATE TABLE resource_bookings(id uuid,appointment_id uuid,clinic_id uuid,status text,booking_date date,start_time time,end_time time,resource_id uuid,updated_at timestamptz);
 CREATE TABLE procedure_bookings(id uuid,clinic_id uuid);
 CREATE TABLE procedure_sessions(id uuid,booking_id uuid,scheduled_date timestamptz,room_id uuid,updated_at timestamptz,status text);
 CREATE TABLE plan_sessions(id uuid,appointment_id uuid,scheduled_date date,scheduled_time time,updated_at timestamptz,session_status text);
 CREATE TABLE clinic_tokens(appointment_id uuid,clinic_id uuid,status text,token_date date,doctor_id uuid,updated_at timestamptz);
 CREATE TABLE audit_logs(clinic_id uuid,user_id uuid,action_type text,entity_type text,entity_id uuid,old_values jsonb,new_values jsonb,metadata jsonb);`);
 await db.exec(readFileSync('supabase/migrations/20261105052727_1dd41e33-2c43-46e8-8262-9944b6bcfb0e.sql','utf8'));
 await db.exec(readFileSync('supabase/migrations/20261105053840_53e9fb7a-73f0-4175-98cc-16b642e73fcc.sql','utf8'));
 await db.exec(readFileSync('supabase/migrations/20261105062049_cbf2b9f9-0805-41bf-b708-8d70d2e9e834.sql','utf8'));
 await db.exec(readFileSync('supabase/migrations/20261130064600_83942de8-9cbe-497b-b6c8-90c044cdd4b0.sql','utf8'));
},30000);
afterAll(async()=>{await db.close();});
beforeEach(async()=>{await db.exec(`TRUNCATE appointments,doctor_profiles,audit_logs; SELECT set_config('app.actor','${doctor}',false); INSERT INTO doctor_profiles VALUES('${doctor}','${doctor}','${clinic}'); INSERT INTO appointments(id,clinic_id,doctor_id,appointment_date,duration_minutes,status) VALUES('${id}','${clinic}','${doctor}','2090-01-01T09:00:00Z',30,'booked');`);});
const move={appointment_id:id,expected_start:'2090-01-01T09:00:00Z',start_time:'2090-01-01T10:00:00Z'};
const run=(moves:object[])=>db.query('SELECT move_clinic_appointments($1,$2::jsonb)',[clinic,JSON.stringify(moves)]);
it('moves in place and records an audit without a cancelled duplicate',async()=>{
 await run([move]); expect((await db.query('SELECT id,status FROM appointments')).rows).toEqual([{id,status:'booked'}]);
 expect((await db.query('SELECT action_type FROM audit_logs')).rows).toEqual([{action_type:'appointment_rescheduled'}]);
});
it('rolls back conflicting moves and their audit',async()=>{
 await db.exec(`INSERT INTO appointments(id,clinic_id,doctor_id,appointment_date,duration_minutes,status) VALUES('${other}','${clinic}','${doctor}','2090-01-01T10:00:00Z',30,'booked')`);
 await expect(run([move])).rejects.toThrow('Time slot conflict'); expect((await db.query('SELECT * FROM audit_logs')).rows).toHaveLength(0);
});
it('commits a confirmed two-appointment shift together',async()=>{
 await db.exec(`INSERT INTO appointments(id,clinic_id,doctor_id,appointment_date,duration_minutes,status) VALUES('${other}','${clinic}','${doctor}','2090-01-01T10:00:00Z',30,'booked')`);
 await run([move,{appointment_id:other,expected_start:'2090-01-01T10:00:00Z',start_time:'2090-01-01T10:30:00Z'}]); expect((await db.query('SELECT * FROM audit_logs')).rows).toHaveLength(2);
});
it('rejects stale previews and unauthorized callers',async()=>{
 await expect(run([{...move,expected_start:'2090-01-01T08:00:00Z'}])).rejects.toThrow('changed since preview');
 await db.exec(`SELECT set_config('app.actor','',false)`); await expect(run([move])).rejects.toThrow('Clinic access required');
});
const retrospectiveTime = async (days = 0) => {
 const result = await db.query<{time:string}>(`SELECT (((now() AT TIME ZONE 'Asia/Kolkata')::date - $1::int)::timestamp AT TIME ZONE 'Asia/Kolkata')::text AS time`,[days]);
 return result.rows[0].time;
};
it('saves an explicit single retrospective move today without changing visit status',async()=>{
 const time=await retrospectiveTime();
 await run([{...move,start_time:time,allow_elapsed_today:true}]);
 expect((await db.query('SELECT status FROM appointments')).rows).toEqual([{status:'booked'}]);
 expect((await db.query('SELECT action_type FROM audit_logs')).rows).toEqual([{action_type:'appointment_rescheduled'}]);
});
it('rejects yesterday even with retrospective authorization',async()=>{
 await expect(run([{...move,start_time:await retrospectiveTime(1),allow_elapsed_today:true}])).rejects.toThrow('Choose today or a future day');
});
it('keeps elapsed moves blocked without an explicit retrospective request',async()=>{
 await expect(run([{...move,start_time:await retrospectiveTime()}])).rejects.toThrow('retrospective time requires');
});
it('does not let a multi-appointment Shuffle use retrospective authorization',async()=>{
 await expect(run([{...move,start_time:await retrospectiveTime(),allow_elapsed_today:true},{...move,appointment_id:other}])).rejects.toThrow('retrospective time requires');
});