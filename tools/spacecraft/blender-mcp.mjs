// Local authoring utility; never imported by the application.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
const [tool = 'execute_blender_code', input] = process.argv.slice(2);
const args = input ? JSON.parse(await readFile(input, 'utf8')) : {};
const python = process.env.BLENDER_MCP_PYTHON ?? 'C:/dev/blender_mcp/mcp/.venv/Scripts/python.exe';
const cwd = path.resolve(path.dirname(python), '../..');
const client = new Client({ name: 'solar-telescope-authoring', version: '1.0' });
try {
  await client.connect(new StdioClientTransport({ command: python, args: ['-m', 'blmcp'], cwd }));
  const result = await client.callTool({ name: tool, arguments: args });
  for (const item of result.content ?? []) {
    if (item.type === 'image') {
      const output = process.env.BLENDER_CAPTURE ?? 'validation/spacecraft/blender-viewport.png';
      await mkdir(path.dirname(output), { recursive: true });
      await writeFile(output, Buffer.from(item.data, 'base64'));
      console.log(output);
    } else if (item.type === 'text') console.log(item.text);
  }
  if (result.isError || result.structuredContent?.status === 'error') process.exitCode = 1;
} finally { await client.close(); }
