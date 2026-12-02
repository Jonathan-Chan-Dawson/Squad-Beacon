import { test,expect } from "@playwright/test";
import { Readable } from "node:stream";
import handlerModule from "../../server/guest/handler.cjs";
import presentation from "../../server/guest/presentation.cjs";
import { guestDatabase,guestIds as ids } from "../guestDatabase";

test("canonical external planning: Ping, vote, time, Plan, result, returning access and claiming",async({page,context})=>{
  test.setTimeout(90000);
  const f=await guestDatabase(),origin="https://guest.example",tokens:Record<string,string>={};
  const after=(h:number)=>new Date(Date.now()+h*3600000).toISOString();
  const draft=(title="An option")=>({title,description:"PRIVATE detail",category:"Social",mode:"squad",starts_at:after(48),ends_at:after(49),timezone:"UTC",approval_required:false,audience:"friends",audience_id:null,target_count:null,label:"PRIVATE venue",latitude:40,longitude:-90,online_url:null,aspiration_ids:[]});
  const action=async(name:string,payload:any,actor=ids.host)=>{await f.role("authenticated",actor);const r=(await f.db.query<any>("select public.beacon_action($1,$2,gen_random_uuid()) result",[name,JSON.stringify(payload)])).rows[0].result;await f.role("service_role");return r;};
  const share=async(kind:string,id:string,settings={})=>{const token=presentation.newToken();await f.share(id,presentation.hashToken(token),kind==="plan"?"preview":"participate",kind,settings);tokens[id]=token;};
  const slots=[48,72].map(h=>({id:crypto.randomUUID(),starts_at:after(h),ends_at:after(h+1),timezone:"UTC"}));
  const thread=async(kind:string,method="pick_one",createFixtureLink=true)=>{const id=String((await action("create_planning_thread",{kind,title:`External ${kind}`,body:"PRIVATE discussion",audience:"friends",audience_id:null,deadline_at:after(2),vote_method:method,...(kind==="ping"||kind==="time"?{payload:draft()}:{}),...(kind==="time"?{slots}:{})})).id);if (createFixtureLink) await share("decision",id);return id;};
  const option=async(tid:string,title:string)=>{const id=String((await action("add_council_proposal",{thread_id:tid,payload:draft(title)})).id);await action("approve_council_proposal",{thread_id:tid,proposal_id:id,approved:true});return id;};
  const transport={
    rpc:async(name:string,v:any)=>{const keys:Record<string,string[]>={guest_preview:["link_hash","actor","target"],guest_share_link:["actor","command","kind","target","settings","new_hash","new_ciphertext"],guest_auth_limit:["rate_key","command"],guest_identity:["actor","display_name","birth"],guest_respond:["link_hash","actor","command","payload","request","target"],guest_claim:["guest_id","member_id","command"]};if(!keys[name])throw new Error(name);return f.rpc(name,keys[name].map(k=>v[k]??null));},
    auth:async(path:string,body:any,bearer:string)=>{if(path==="otp")return {};if(path==="verify"&&body.token==="123456"){const member=body.email==="member@example.com";return{access_token:member?"member.session":"guest.session",refresh_token:"refresh",user:{id:member?ids.member:ids.guest,email_confirmed_at:"yes"}};}if(path==="user"&&["guest.session","member.session","host.session"].includes(bearer))return{id:bearer==="host.session"?ids.host:bearer==="member.session"?ids.member:ids.guest,email_confirmed_at:"yes"};throw new Error("Unverified fixture identity");},
  };
  const handler=handlerModule.createHandler({env:{SB_GUEST_ENABLED:"true",SB_PUBLIC_ORIGIN:origin,SUPABASE_URL:"https://backend.example",SUPABASE_SERVICE_ROLE_KEY:"fixture",SB_GUEST_RATE_SECRET:"fixture",NODE_ENV:"test"},fetcher:async(url:string,options:any)=>{
    try {const path=new URL(url).pathname,body=options.body?JSON.parse(options.body):{};const data=path.startsWith('/rest/v1/rpc/')?await transport.rpc(path.split('/').at(-1)!,body):await transport.auth(path.slice('/auth/v1/'.length),body,String(options.headers.Authorization).slice(7));return new Response(JSON.stringify(data??null),{status:200});}
    catch(error){return new Response(JSON.stringify({message:(error as Error).message}),{status:400});}
  }});
  await context.route(`${origin}/**`,async route=>{const request=route.request(),req=Readable.from(request.postData()?[request.postData()!]:[]) as any;Object.assign(req,{method:request.method(),url:request.url(),headers:await request.allHeaders()});const res={statusCode:200,headers:{} as Record<string,string>,body:"",setHeader(k:string,v:string){this.headers[k.toLowerCase()]=v;},end(v=""){this.body=v;}};await handler(req,res);await route.fulfill({status:res.statusCode,headers:res.headers,body:res.body});});
  const visit=(id:string)=>page.goto(`${origin}/g/${tokens[id]}`);
  const verify=async(email="outside@example.com")=>{await page.getByLabel("Email",{exact:true}).fill(email);await page.getByRole("button",{name:"Email a verification code"}).click();await page.getByLabel("Verification code").fill("123456");await page.getByLabel("Your name").fill("Outside Planner");await page.getByLabel("Date of birth").fill("1990-01-01");await page.getByRole("button",{name:"Verify and continue"}).click();};
  try {
    // The organizer creates the actual URL through the sharing API. A fresh
    // guest opens that URL and submits availability without a member sign-in.
    const time=await thread("time","pick_one",false);
    const settings={access:"participate",preview_title:"External time",expires_at:after(24)};
    const request=Readable.from([JSON.stringify({action:"share",command:"enable",kind:"decision",target:time,settings})]) as any;
    Object.assign(request,{method:"POST",url:`${origin}/api/guest`,headers:{origin,"content-type":"application/json","x-sb-guest":"1",authorization:"Bearer host.session"}});
    const response={statusCode:200,body:"",setHeader(){},end(body=""){this.body=body;}};
    await handler(request,response);
    expect(response.statusCode,response.body).toBe(200);
    const {url}=JSON.parse(response.body);
    expect(url).toMatch(/^https:\/\/guest\.example\/g\/[A-Za-z0-9_-]+$/);
    tokens[time]=new URL(url).pathname.split("/").at(-1)!;
    await page.goto(url);
    await expect(page.getByRole("heading",{name:"External time"})).toBeVisible();
    await verify();
    const choices=page.locator("#planning-form fieldset");
    await choices.nth(0).getByRole("radio",{name:"Yes",exact:true}).check();
    await choices.nth(1).getByRole("radio",{name:"Maybe",exact:true}).check();
    await page.getByRole("button",{name:"Save availability"}).click();
    await expect(page.getByText("Your availability is saved.")).toBeVisible();

    const ping=await thread("ping");await visit(ping);await page.getByRole("combobox",{name:"Your response"}).selectOption("interested");await page.getByLabel("Available after").fill(after(6).slice(0,16));await page.getByRole("button",{name:"Save response"}).click();await expect(page.getByText("Your response is saved: interested.")).toBeVisible();
    const vote=await thread("vote");await option(vote,"First choice");const winner=await option(vote,"Second choice");await visit(vote);await page.getByRole("radio",{name:/First choice/}).check();await page.getByRole("button",{name:"Save vote"}).click();await expect(page.getByText("Your vote is saved.")).toBeVisible();await page.getByRole("radio",{name:/Second choice/}).check();await page.getByRole("button",{name:"Save vote"}).click();await expect(page.getByRole("radio",{name:/Second choice/})).toBeChecked();await page.screenshot({path:"test-results/guest-vote-phone.png",fullPage:true});
    const approval=await thread("vote","approval");await option(approval,"Morning");await option(approval,"Evening");await visit(approval);await page.getByRole("checkbox",{name:/Morning/}).check();await page.getByRole("checkbox",{name:/Evening/}).check();await page.getByRole("button",{name:"Save vote"}).click();await expect(page.getByRole("checkbox",{name:/Morning/})).toBeChecked();
    await visit(time);
    const extra={id:crypto.randomUUID(),starts_at:after(96),ends_at:after(97),timezone:"UTC"};await action("amend_planning_slots",{thread_id:time,slots_revision:1,slots:[...slots,extra]});await page.getByRole("button",{name:"Save availability"}).click();await expect(page.getByRole("status").filter({hasText:"Proposed times changed. Refresh before saving."})).toBeVisible();await page.reload();await page.getByRole("checkbox",{name:"None of these times work"}).check();await page.getByRole("button",{name:"Save availability"}).click();await expect(page.getByText("Your availability is saved.")).toBeVisible();await page.screenshot({path:"test-results/guest-time-phone.png",fullPage:true});
    const draw=await thread("draw");await option(draw,"Draw option");await visit(draw);await expect(page.getByText("Draw option",{exact:true})).toBeVisible();await expect(page.locator('form')).toHaveCount(0);
    const plan=String((await action("create_living_plan",{title:"Shared day",timezone:"UTC",description:"SECRET chat",stops:[{title:"Selected coffee"},{title:"SECRET stop"}]})).id);const linked=String((await action("add_plan_stop",{plan_id:plan,thread_id:time})).id);await f.role("root");const selected=(await f.db.query<any>("select id from public.plan_stops where plan_id=$1 and title='Selected coffee'",[plan])).rows[0].id;await share("plan",plan,{stop_ids:[selected,linked]});await visit(plan);await expect(page.getByRole("heading",{name:"Selected coffee"})).toBeVisible();await expect(page.getByText(/SECRET|PRIVATE/)).toHaveCount(0);await expect(page.getByRole("link",{name:"View shared stop"})).toHaveCount(1);await page.screenshot({path:"test-results/guest-plan-phone.png",fullPage:true});
    await f.role("root");await f.db.query("update public.planning_threads set deadline_at=now()-interval '1 second' where id=$1",[vote]);await f.role("service_role");await visit(vote);await expect(page.getByRole("button",{name:"Save vote"})).toHaveCount(0);const result=await action("resolve_planning_thread",{thread_id:vote,proposal_id:winner,confirmed:true});await page.reload();await expect(page.getByRole("link",{name:"View resulting Beacon"})).toHaveCount(0);await share("beacon",result.activity_id);await page.reload();await page.getByRole("link",{name:"View resulting Beacon"}).click();await expect(page.getByText("Your response: Going")).toHaveCount(0);await page.getByRole("button",{name:"Going",exact:true}).click();await expect(page.getByText("Your response: Going")).toBeVisible();await expect(page.getByRole("link",{name:"Add to calendar"})).toHaveAttribute("href",new RegExp(`calendar\\.ics\\?target=${result.activity_id}`));
    await action("rsvp",{id:result.activity_id,status:"interested"},ids.member);
    const claim=async(command:string)=>page.evaluate(async(command)=>{const response=await fetch('/api/guest',{method:'POST',headers:{'Content-Type':'application/json','X-SB-Guest':'1',Authorization:'Bearer member.session'},body:JSON.stringify({action:'claim',command})});return response.json();},command);
    expect((await claim('preview')).conflicts).toBe(1);expect((await claim('confirm')).claimed).toBe(true);await page.reload();await verify("member@example.com");await expect(page.getByText("Your response: Interested")).toBeVisible();
    await f.role("root");expect((await f.db.query<any>("select * from public.rsvps where activity_id=$1",[result.activity_id])).rows).toEqual([expect.objectContaining({user_id:ids.member,status:"interested"})]);
  } finally {await f.db.close();}
});
