import test from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {recordingTools} from '@vizualmodel/vizuallab-shell/recording-tools';

test('the actual Solar MCP entry advertises all shared capture tools',async()=>{
 const client=new Client({name:'capture-discovery-validation',version:'1'});
 const transport=new StdioClientTransport({command:process.execPath,args:['--import','tsx','model-service/mcp.ts'],
  env:{...Object.fromEntries(Object.entries(process.env).filter((entry):entry is [string,string]=>entry[1]!==undefined)),COMPANION_URL:'http://127.0.0.1:9',COMPANION_TOKEN:'offline-test'},stderr:'pipe'});
 try {
  await client.connect(transport);
  const listed=await client.listTools();
  for(const tool of recordingTools){
   const actual=listed.tools.find(item=>item.name===tool.name);assert.ok(actual);
   assert.equal(actual.annotations?.readOnlyHint,tool.operation==='read');
   assert.deepEqual(actual.inputSchema.required??[],tool.inputSchema.required??[]);
  }
 } finally {await client.close();}
});
