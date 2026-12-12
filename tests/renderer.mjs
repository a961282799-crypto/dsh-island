import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {STATES} from '../src/state.js';
import {summarizeCall} from '../src/approvals.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const require=createRequire(process.env.DSH_TEST_DEPS?resolve(process.env.DSH_TEST_DEPS,'../package.json'):new URL('../package.json',import.meta.url));
const {chromium}=require('playwright');
const browser=await chromium.launch({headless:true,channel:process.env.DSH_BROWSER_CHANNEL||undefined});
try {
  const context=await browser.newContext({viewport:{width:440,height:540},reducedMotion:'reduce'});
  await context.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.host!=='island.test'||!/^\/(desktop|src|assets)\/[a-z\-.]+$/.test(u.pathname))return route.abort();
    return route.fulfill({path:join(root,u.pathname)});
  });
  const page=await context.newPage(),errors=[];
  await page.clock.install();
  page.setDefaultTimeout(4500);
  page.on('pageerror',e=>errors.push(e.message));
  const settings={position:'top-center',scale:1,motion:'reduced'};
  const idle={state:'idle',activeCount:0};
  const prefs={details:true,popups:false,hoverExpand:false,chat:true,approvals:true,questions:true};
  await page.addInitScript(initial=>{
    window.sent=[];
    const log=type=>(...args)=>window.sent.push([type,...args]);
    window.island={
      initial:async()=>initial,ready:()=>{window.ready=true;},subscribe:fn=>{window.snapshot=fn;return()=>{};},onBlur:fn=>{window.dismiss=fn;return()=>{};},
      chat:log('chat'),stop:log('stop'),approve:log('approve'),answer:log('answer'),
      engage(){},panel(){},bounds(){},open(){},menu(){}
    };
  },{settings,prefs,activity:idle});
  await page.goto('https://island.test/desktop/index.html');
  await page.waitForFunction(()=>window.ready);
  const feed=(activity,extra={})=>page.evaluate(s=>window.snapshot(s),{settings,prefs,activity,...extra});
  const sent=()=>page.evaluate(()=>window.sent);
  const capture=async name=>{
    if(process.env.DSH_SCREENSHOT_DIR)await page.screenshot({path:join(process.env.DSH_SCREENSHOT_DIR,name+'.png'),omitBackground:true});
  };
  for(const state of Object.keys(STATES)){
    for(const position of ['top-center','top-left','top-right','left-center','right-center','bottom-center']){
      await feed({state},{settings:{...settings,position}});
      assert.ok(await page.evaluate(()=>{
        const b=document.getElementById('island').getBoundingClientRect();
        return b.x>=-1&&b.y>=-1&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1;
      }),state+' '+position);
    }
  }
  console.log('PASS 66 collapsed states and anchors');
  const chat=id=>({sessionId:id,running:true,state:'thinking',title:'项目 '+id});
  const task=(id,turnId=1)=>{
    const other=id==='A'?'B':'A';
    return {state:'thinking',sessionId:id,turnId,title:chat(id).title,stoppable:true,activeCount:2,
      sessions:[id,other].map(i=>({id:i,state:'thinking',title:'项目 '+i})),
      chat:{...chat(id),alternatives:[chat(other)]}};
  };
  const a=task('A'),b=task('B',2);
  await feed(a);
  await page.click('#capsule');
  await page.fill('#chat-input','只改 A 的测试文件');
  await page.click('#stop');
  assert.equal(await page.getAttribute('#stop','data-armed'),'true');
  await feed(b);
  assert.equal(await page.inputValue('#chat-target'),'A');
  assert.equal(await page.getAttribute('#stop','data-armed'),'false');
  assert.ok(await page.isHidden('#stop'));
  await capture('pinned');
  await page.selectOption('#chat-target','B');
  assert.equal(await page.inputValue('#chat-input'),'');
  await page.fill('#chat-input','这是 B 的草稿');
  for(let i=0;i<20;i++){
    const active=i%2?a:b;
    await feed(active);
    assert.deepEqual(await page.locator('#chat-target option').evaluateAll(opts=>opts.map(o=>o.value)),['A','B']);
    await page.selectOption('#chat-target',active.sessionId);
    assert.equal(await page.inputValue('#chat-input'),active===a?'只改 A 的测试文件':'这是 B 的草稿');
    await page.click('#stop');
    await feed(active===a?b:a);
    assert.equal(await page.getAttribute('#stop','data-armed'),'false');
  }
  assert.deepEqual(await sent(),[]);
  await page.press('#chat-input','Enter');
  const [request]=await sent();
  assert.deepEqual(request.slice(2),['A','只改 A 的测试文件','queue']);
  await page.selectOption('#chat-target','B');
  await feed(b,{chatResults:{[request[1]]:{ok:true,mode:'queue'}}});
  assert.equal(await page.inputValue('#chat-input'),'这是 B 的草稿');
  await page.selectOption('#chat-target','A');
  assert.equal(await page.inputValue('#chat-input'),'');
  await page.selectOption('#chat-target','B');
  await page.press('#chat-input','Enter');
  const failed=(await sent()).at(-1);
  assert.equal(failed[2],'B');
  await feed(b,{chatResults:{[failed[1]]:{ok:false,reason:'请重试'}}});
  assert.equal(await page.inputValue('#chat-input'),'这是 B 的草稿');
  assert.ok(await page.isEnabled('#chat-send'));
  await page.click('#stop');
  await feed(task('B',3));
  assert.equal(await page.getAttribute('#stop','data-armed'),'false');
  await page.click('#stop');
  await page.evaluate(()=>window.dismiss());
  await page.click('#capsule');
  await page.click('#stop');
  assert.equal((await sent()).length,2);
  await page.click('#stop');
  assert.deepEqual((await sent()).at(-1),['stop','B',3]);
  await page.click('#stop');
  await page.clock.fastForward(3200);
  assert.equal(await page.getAttribute('#stop','data-armed'),'false');
  await page.press('#chat-input','Enter');
  const timedOut=(await sent()).at(-1);
  await page.clock.fastForward(36000);
  assert.match(await page.textContent('#chat-status'),/核对/);
  await page.fill('#chat-input','保留 B 的新草稿');
  await feed(b,{chatResults:{[timedOut[1]]:{ok:true,mode:'queue'}}});
  assert.equal(await page.inputValue('#chat-input'),'保留 B 的新草稿');
  await feed({...a,chat:chat('A')});
  assert.equal(await page.inputValue('#chat-target'),'B');
  assert.ok(await page.isDisabled('#chat-send'));
  assert.ok(await page.isHidden('#stop'));
  await page.press('#chat-input','Enter');
  assert.deepEqual((await sent()).at(-1),timedOut);
  console.log('PASS 20 task changes, pinned drafts, receipts, blur and stale turn rejection');

  const question={id:'q1',question:'蓝鲸项目需要哪些交付物？',multiSelect:true,
    options:Array.from({length:8},(_,i)=>({label:'选项 '+(i+1),description:'包含第 '+(i+1)+' 部分的测试报告'}))};
  const ask={state:'waiting',questions:[{callId:'q',questions:[question,{id:'q2',question:'补充说明',options:[]}]}]};
  const approval=(id,command)=>({state:'waiting',approvals:[{id,title:'蓝鲸项目',toolName:'bash',reason:'蓝鲸内部操作',
    detail:summarizeCall('bash',{command})}]});
  const fits=async selector=>page.evaluate(selector=>{
    const inside=document.getElementById('island').getBoundingClientRect();
    const box=document.querySelector(selector).getBoundingClientRect();
    return box.height>0 && box.top>=inside.top && box.bottom<=inside.bottom-6 && box.right<=inside.right;
  },selector);
  await feed(ask);
  assert.ok(await fits('#ask-next'));
  assert.ok(await fits('.footer'));
  await capture('question');
  await page.mouse.move(200,280);
  await page.mouse.wheel(0,600);
  await page.waitForFunction(()=>document.getElementById('ask-body').scrollTop>0);
  await page.locator('.ask-opt').last().click();
  await page.click('#ask-next');
  await page.click('#ask-back');
  assert.equal(await page.locator('.ask-opt').last().getAttribute('aria-pressed'),'true');
  await page.click('#ask-next');
  await page.fill('#ask-custom','补充');
  await page.click('#ask-next');
  assert.deepEqual((await sent()).at(-1),['answer','q',[{id:'q1',selected:['选项 8']},{id:'q2',selected:[],custom:'补充'}]]);
  const large={...b,activeCount:4,detail:{plan:{current:'处理文件',total:3,done:1},trail:['read','edit','bash']},
    sessions:[...b.sessions,{id:'C',state:'thinking'},{id:'D',state:'thinking'}]};
  await feed(large);
  await page.fill('#chat-input','一\n二\n三\n四\n五');
  assert.ok(await fits('.footer'));
  assert.ok(await page.$eval('#panel-content',e=>e.scrollHeight>e.clientHeight));
  await capture('long');
  console.log('PASS scrollable questions, previous answer, eighth option, fixed footer and multi-line chat');

  await page.press('#chat-input','Escape');
  await feed(approval('x','echo hi'));
  await page.waitForTimeout(700);
  await page.click('#capsule');
  assert.ok(await page.isDisabled('#approve-allow'));
  await page.waitForTimeout(680);
  assert.ok(await page.isEnabled('#approve-allow'));
  await feed(approval('x','echo hi'),{visible:false});
  assert.ok(await page.isDisabled('#approve-allow'));
  await feed(approval('x','echo hi'),{visible:true});
  assert.ok(await page.isDisabled('#approve-allow'));
  await page.waitForTimeout(680);
  assert.ok(await page.isEnabled('#approve-allow'));
  await feed(approval('y','echo '+'a'.repeat(700)));
  assert.ok(await page.isDisabled('#approve-reject'));
  await page.waitForTimeout(680);
  assert.ok(await page.isDisabled('#approve-allow'));
  assert.ok(await page.isEnabled('#approve-reject'));
  assert.ok(await fits('#approve-reject'));
  await capture('incomplete');
  await page.$eval('#approve-body',el=>{el.scrollTop=el.scrollHeight;});
  assert.ok(await page.$eval('#approve-body',el=>el.scrollTop>0));
  await page.click('#approve-reject');
  assert.deepEqual((await sent()).at(-1),['approve','y','rejected']);
  await feed(approval('new','echo next'));
  assert.equal(await page.$eval('#approve-body',el=>el.scrollTop),0);
  for(const item of [approval('z','echo 蓝鲸'),ask,b]){
    await feed(item);
    await feed(item,{prefs:{...prefs,details:false},history:{recent:[{key:'s',title:'蓝鲸'}]}});
    const dom=await page.evaluate(()=>document.body.innerHTML+Array.from(document.querySelectorAll('input,textarea')).map(e=>e.value).join());
    assert.doesNotMatch(dom,/蓝鲸|项目 A|项目 B|测试报告/);
    for(const selector of ['#approve','#ask','#chat','#stop'])assert.ok(await page.isHidden(selector));
    assert.ok(await fits('.footer'));
  }
  await capture('private');
  console.log('PASS approval lock starts on visibility, incomplete request is reject-only, private DOM is cleared');

  const stats=await context.newPage();
  stats.on('pageerror',e=>errors.push(e.message));
  await stats.addInitScript(()=>{
    window.usageStats={request(){},subscribe:fn=>{window.deliver=fn;}};
  });
  await stats.goto('https://island.test/desktop/stats.html');
  const usage={range:'today',byHour:true,scanned:1,
    totals:{tokens:120,input:120,cacheRead:0,output:0,cost:0,turns:1,completed:1,ms:50},
    buckets:[{label:'0:00',input:120,cacheRead:0,output:0}],
    sessions:[{id:'secret-id',title:'蓝鲸项目',tokens:120,turns:1,items:[]}],
    models:[{model:'secret-model',tokens:120,turns:1}]};
  const deliver=d=>stats.evaluate(d=>window.deliver(d),d);
  await deliver(usage);
  assert.match(await stats.content(),/蓝鲸项目/);
  await deliver({reset:true,private:true});
  assert.doesNotMatch(await stats.content(),/蓝鲸|secret-/);
  await deliver(usage);
  assert.doesNotMatch(await stats.content(),/蓝鲸|secret-/);
  await deliver({...usage,private:true});
  assert.doesNotMatch(await stats.content(),/蓝鲸|secret-/);
  assert.equal(await stats.textContent('#k-tokens'),'120');
  await deliver({reset:true,private:false});
  await deliver(usage);
  assert.match(await stats.content(),/蓝鲸项目/);
  console.log('PASS statistics redact immediately, ignore late results and restore after privacy is disabled');
  assert.deepEqual(errors,[]);
  console.log('PASS renderer in Chromium '+browser.version());
} finally { await browser.close(); }
