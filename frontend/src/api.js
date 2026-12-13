import axios from 'axios';
const api=axios.create({baseURL:(import.meta.env.VITE_API_URL||'http://localhost:4000')+'/api'});
api.interceptors.request.use(config=>{const token=localStorage.getItem('invoiceflow_token');if(token)config.headers.Authorization=`Bearer ${token}`;return config;});
api.interceptors.response.use(r=>r,err=>{if(err.response?.status===401&& !/auth\/login|auth\/register/.test(err.config?.url||'')){localStorage.removeItem('invoiceflow_token');window.dispatchEvent(new Event('invoiceflow-logout'));}return Promise.reject(err);});
export const errorMessage=e=>e.response?.data?.error||e.message||'Something went wrong';
export default api;
