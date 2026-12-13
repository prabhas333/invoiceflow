import jwt from 'jsonwebtoken';
import { AppError } from './service.js';
const secret=()=>process.env.JWT_SECRET;
const mcpSecret=()=>process.env.MCP_TOKEN_SECRET;
export function jwtToken(user){return jwt.sign({sub:user.id,type:'app'},secret(),{expiresIn:'7d'});}
export function connectorToken(user){return jwt.sign({sub:user.id,type:'mcp'},mcpSecret(),{expiresIn:'90d',issuer:'invoiceflow'});}
export function requireAuth(req,res,next){try{const token=/^Bearer (.+)$/i.exec(req.headers.authorization||'')?.[1];if(!token)throw new Error('Missing bearer token');const decoded=jwt.verify(token,secret());if(decoded.type!=='app')throw new Error('Invalid token type');req.userId=decoded.sub;next();}catch{next(new AppError('Unauthorized',401));}}
export function mcpUser(req){try{const token=/^Bearer (.+)$/i.exec(req.headers.authorization||'')?.[1];if(!token)throw Error();const decoded=jwt.verify(token,mcpSecret(),{issuer:'invoiceflow'});if(decoded.type!=='mcp')throw Error();return decoded.sub;}catch{throw new AppError('Invalid MCP token',401);}}
