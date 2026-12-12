import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import childProcess from 'node:child_process';
import {syncBuiltinESMExports} from 'node:module';
import {apply} from '../src/host.js';

// Exercise the host lifecycle without starting a window, calling an API or touching a real profile.
function fixture(t) {
  const dir=mkdtempSync(join(tmpdir(),'island-window-'));
  const prev=process.env.DSH_ISLAND_ELECTRON;
  process.env.DSH_ISLAND_ELECTRON=process.execPath;
  const messages=[],child=new EventEmitter(),hooks=new Map();
  Object.assign(child,{connected:true,stderr:new EventEmitter(),send(message,cb){messages.push(message);cb?.();}});
  const spawn=t.mock.method(childProcess,'spawn',()=>child);
  syncBuiltinESMExports();
  let dispose;
  t.after(()=>{
    dispose?.();
    spawn.mock.restore();
    syncBuiltinESMExports();
    if(prev===undefined)delete process.env.DSH_ISLAND_ELECTRON;
    else process.env.DSH_ISLAND_ELECTRON=prev;
    rmSync(dir,{recursive:true,force:true});
  });
  const agent={session:{id:'secret-session'},status:'running'};
  const agents={list:()=>[agent],roots:()=>[agent],get:()=>agent};
  const ctx={
    agents,get:name=>name==='agents'?agents:undefined,
    on(name,fn){
      if(!hooks.has(name))hooks.set(name,new Set());
      hooks.get(name).add(fn);
      return ()=>hooks.get(name).delete(fn);
    },
    effect(fn){dispose=fn();}
  };
  const config={allowStandalone:true,dataDir:dir,balance:false};
  apply(ctx,config);
  const emit=(name,...args)=>[...hooks.get(name)].map(fn=>fn(...args))[0];
  const send=msg=>child.emit('message',msg);
  const settings=patch=>{Object.assign(config,patch);emit('loader/volatile-update');};
  const request=()=>emit('approval/request',{agent,toolName:'bash',callId:'x'},async()=>'unavailable');
  const ask=()=>emit('user-questions/request',{
    agent,wait:{callId:'q',timed:true},questions:[{id:'1',question:'secret-question'}]
  },async()=>{throw Object.assign(new Error('unavailable'),{code:'NO_PROVIDER'});});
  return {agent,child,emit,send,settings,request,ask,messages,spawn};
}

test('only a ready, visible window joins pending decisions, and losing it releases both waits',async t=>{
  const {child,send,request,ask,settings,spawn}=fixture(t);
  assert.equal(await request(),'unavailable');
  await assert.rejects(ask(),{code:'NO_PROVIDER'});
  send({type:'ready',visible:false});
  assert.equal(await request(),'unavailable');
  for(const action of ['hide','privacy','disconnect']){
    settings({details:true});
    send({type:'visibility',visible:true});
    let settled=false;
    const decision=request().then(value=>{settled=true;return value;});
    const question=assert.rejects(ask(),{code:'NO_PROVIDER'});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(settled,false);
    if(action==='hide')send({type:'visibility',visible:false});
    if(action==='privacy')settings({details:false});
    if(action==='disconnect'){child.connected=false;child.emit('disconnect');}
    assert.equal(await decision,'unavailable');
    await question;
    assert.equal(await request(),'unavailable');
  }
  child.emit('exit',0,null);
  settings({popups:false});
  assert.equal(spawn.mock.callCount(),1,'an unrelated setting must not reopen a manually closed window');
});

test('privacy updates redact host IPC immediately and correlate concurrent statistics requests', t=>{
  const {agent,emit,send,settings,messages}=fixture(t);
  send({type:'ready',visible:true});
  const start=Date.now()-1000;
  for(const [seq,[type,data]] of [
    ['session/title',{title:'secret-title'}],['turn/start',{}],
    ['assistant/attempt',{source:{model:'secret-model'}}],
    ['assistant/message',{usage:{inputTokens:123}}],['turn/end',{reason:{kind:'completed'}}]
  ].entries())emit('session/event',agent.session,{seq,type,data,time:start+seq});
  send({type:'stats',range:'7d',requestId:1});
  assert.match(JSON.stringify(messages.at(-1)),/secret-title/);
  messages.length=0;
  settings({details:false});
  send({type:'stats',range:'7d',requestId:2});
  assert.equal(messages.at(-1).requestId,2);
  assert.equal(messages.at(-1).data.totals.tokens,123);
  assert.equal(messages.at(-1).data.private,true);
  assert.ok(messages.some(m=>m.type==='activity'&&m.data.state==='completed'));
  assert.doesNotMatch(JSON.stringify(messages),/secret-/);
  settings({details:true});
  send({type:'stats',range:'7d',requestId:3});
  assert.match(JSON.stringify(messages.at(-1)),/secret-title/);
});
