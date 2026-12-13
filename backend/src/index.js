import {app} from './app.js';
const keys=['DATABASE_URL','JWT_SECRET','MCP_TOKEN_SECRET'];
for(const key of keys)if(!process.env[key]||((key!=='DATABASE_URL')&&process.env[key].length<32))throw new Error(`${key} is missing or too short`);
const port=Number(process.env.PORT)||4000;app.listen(port,'0.0.0.0',()=>console.log(`InvoiceFlow backend listening on ${port}`));
