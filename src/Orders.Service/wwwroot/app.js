import { createDraftStorage } from './draft-store.mjs';
'use strict';
const $ = id => document.getElementById(id);
const money = value => new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND',maximumFractionDigits:0}).format(value);
const labels={Pending:'Đang xác nhận',Accepted:'Đã chấp nhận',Rejected:'Đã từ chối'};
let products=[], orders=[], cart=new Map(), adjusting=null, refreshing=false, submitting=false;
let orderPage=1,orderSize=10,orderQuery='',orderStatus='',orderTotal=0,orderTotalAll=0,orderRequest=0;
let historyProduct=null,historyPage=1,historyTotal=0,historyRequest=0;
let pendingSubmission=null,draftStorage=null,currentUser=null,csrfToken='',authEpoch=0,confirmation=null,editing=null,productPage=1;
const roleNames={Admin:'Quản trị',Warehouse:'Nhân viên kho',Sales:'Nhân viên bán hàng'};
const canCatalog=()=>currentUser?.role==='Admin';
const canStock=()=>['Admin','Warehouse'].includes(currentUser?.role);
const canSell=()=>['Admin','Sales'].includes(currentUser?.role);
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function notice(message,error=false){$('notice').hidden=false;$('notice').className=error?'error':'';$('notice').textContent=message;}
async function api(path,options={}){
 const method=options.method||'GET';const response=await fetch(path,{...options,headers:{'Content-Type':'application/json',...(method==='GET'?{}:{'X-CSRF-TOKEN':csrfToken}),...options.headers},signal:AbortSignal.timeout(12000)});
 const text=await response.text();let data;try{data=text?JSON.parse(text):{};}catch{data={title:'Phản hồi không hợp lệ. Hãy thử lại.'};}
 if(!response.ok){if(response.status===401&&path!=='/auth/login'&&path!=='/auth/me')showLogin('Phiên đăng nhập đã hết hạn. Giỏ nháp được giữ cho tài khoản của bạn.');const error=new Error(data.title||'Yêu cầu thất bại. Hãy thử lại.');error.status=response.status;throw error;}return data;
}
function saveDraft(){if(!draftStorage||!canSell())return;try{draftStorage.saveDraft($('customer').value,[...cart].map(([productId,quantity])=>({productId,quantity})));$('draft-message').textContent='Đã lưu giỏ nháp trên trình duyệt này.';}catch{$('draft-message').textContent='Không thể lưu giỏ nháp. Kiểm tra quyền lưu trữ của trình duyệt.';}}
function showLogin(message=''){
 authEpoch++;currentUser=null;csrfToken='';draftStorage=null;cart.clear();pendingSubmission=null;products=[];orders=[];orderRequest++;historyRequest++;
 document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('app-root').hidden=true;$('login-view').hidden=false;$('login-error').textContent=message;$('password').value='';
}
async function enterApp(user){
 authEpoch++;currentUser=user;csrfToken=(await api('/auth/csrf')).token;draftStorage=createDraftStorage(localStorage,user.id);
 const draft=draftStorage.loadDraft();pendingSubmission=draftStorage.loadPending();cart=new Map((pendingSubmission?.body.items||draft.items).map(i=>[i.productId,i.quantity]));$('customer').value=pendingSubmission?.body.customerName||draft.customerName;
 $('login-view').hidden=true;$('app-root').hidden=false;$('staff-label').textContent=user.username+' · '+roleNames[user.role];$('password').value='';$('notice').hidden=true;
 $('cart-panel').hidden=!canSell();$('products-view').classList.toggle('without-cart',!canSell());$('new-product').hidden=!canCatalog();
 orderPage=1;orderQuery='';orderStatus='';$('order-filters').reset();switchView('products');renderCart();
 if(pendingSubmission)notice('Có đơn chưa nhận được kết quả. Bấm thử lại để xác nhận cùng yêu cầu, không tạo đơn khác.');
 await refresh();
}
function button(text,cls,action,label){const b=node('button',cls,text);b.type='button';if(label)b.setAttribute('aria-label',label);b.onclick=action;return b;}
function renderProducts(){
 $('stat-products').textContent=products.length;$('stat-stock').textContent=products.reduce((n,p)=>n+p.stock,0).toLocaleString('vi-VN');$('stat-low').textContent=products.filter(p=>p.stock>0&&p.stock<=10).length;$('stat-out').textContent=products.filter(p=>p.stock===0).length;
 const query=$('search').value.trim().toLocaleLowerCase('vi');const filtered=products.filter(p=>(p.name+' '+p.sku).toLocaleLowerCase('vi').includes(query));productPage=Math.min(productPage,Math.max(1,Math.ceil(filtered.length/10)));const rows=filtered.slice((productPage-1)*10,productPage*10);$('product-count').textContent=`${filtered.length} sản phẩm trong danh mục`;$('product-page-label').textContent=`Trang ${productPage} / ${Math.max(1,Math.ceil(filtered.length/10))}`;$('products-prev').disabled=productPage<=1;$('products-next').disabled=productPage*10>=filtered.length;
 $('product-rows').replaceChildren();
 for(const p of rows){const tr=node('tr');const name=node('td');name.append(node('span','product-icon','▧'));const text=node('div','',p.name);text.append(node('small','',p.sku));name.append(text);const stock=node('td');stock.append(node('span','badge '+(!p.isActive||p.stock===0?'out':p.stock<=10?'low':''),!p.isActive?'Ngừng kinh doanh':p.stock===0?'Hết hàng':`${p.stock} có sẵn`));const actions=node('td');if(canCatalog())actions.append(button('Sửa','text-button',()=>openEdit(p),`Sửa ${p.name}`));if(canStock())actions.append(button('Kho','text-button',()=>openStock(p),`Điều chỉnh ${p.name}`));actions.append(button('Lịch sử','text-button',()=>openHistory(p),`Lịch sử tồn kho ${p.name}`));const add=button('+','row-action',()=>{if(submitting)return;if(cart.size>=50&&!cart.has(p.id)){notice('Mỗi đơn tối đa 50 sản phẩm khác nhau.',true);return;}cart.set(p.id,Math.min(1000,(cart.get(p.id)||0)+1));saveDraft();renderCart();},`Thêm ${p.name} vào đơn`);add.disabled=!p.isActive||p.stock===0||submitting||!!pendingSubmission;if(canSell())actions.append(add);tr.append(name,node('td','',money(p.priceVnd)),stock,actions);$('product-rows').append(tr);}
 if(!rows.length){const tr=node('tr');const td=node('td','empty','Chưa có sản phẩm phù hợp.');td.colSpan=4;tr.append(td);$('product-rows').append(tr);}
}
function renderCart(){
 if($('cart-items').contains(document.activeElement)&&document.activeElement.matches('input')&&!submitting)return;
 $('cart-items').replaceChildren();let total=0,count=0;
 for(const[id,quantity]of cart){const p=products.find(p=>p.id===id);const row=node('div','cart-item');const text=node('div','',p?.name||id);text.append(node('small','',p?money(p.priceVnd):'Sản phẩm chưa tải'));const qty=node('input');qty.type='number';qty.required=true;qty.step='1';qty.min='1';qty.max='1000';qty.value=quantity;qty.disabled=submitting||!!pendingSubmission;qty.setAttribute('aria-label',`Số lượng ${p?.name||id}`);qty.oninput=()=>{const value=Number(qty.value);if(!Number.isInteger(value)||value<1||value>1000)return;cart.set(id,value);saveDraft();$('cart-count').textContent=[...cart.values()].reduce((a,b)=>a+b,0);$('cart-total').textContent=money([...cart].reduce((sum,[key,n])=>sum+(products.find(p=>p.id===key)?.priceVnd||0)*n,0));};qty.onchange=()=>{const value=Number(qty.value);if(!Number.isInteger(value)||value<1||value>1000)qty.value=cart.get(id);};const remove=button('×','',()=>{cart.delete(id);saveDraft();renderCart();},`Xóa ${p?.name||id}`);remove.disabled=submitting||!!pendingSubmission;row.append(text,qty,remove);$('cart-items').append(row);count+=quantity;total+=(p?.priceVnd||0)*quantity;}
 if(!cart.size){const empty=node('div','empty');empty.append(node('strong','','Chưa có sản phẩm'),'Chọn dấu + ở danh mục để bắt đầu.');$('cart-items').append(empty);}
 $('cart-count').textContent=count;$('cart-total').textContent=money(total);$('submit-order').disabled=submitting||(!cart.size&&!pendingSubmission);$('submit-order').textContent=submitting?'Đang xác nhận…':pendingSubmission?'Thử lại yêu cầu đã gửi →':'Kiểm tra đơn hàng →';$('customer').disabled=submitting||!!pendingSubmission;
}
function renderOrders(){
 $('order-count').textContent=orderTotalAll;$('order-results').textContent=`${orderTotal} đơn phù hợp / ${orderTotalAll} đơn trong hệ thống`;$('orders-page').textContent=`Trang ${orderPage} / ${Math.max(1,Math.ceil(orderTotal/orderSize))}`;$('order-rows').replaceChildren();
 for(const o of orders){const tr=node('tr');const id=node('td');const block=node('div');block.append(button('#'+o.id.slice(0,8).toUpperCase(),'text-button',()=>showOrder(o.id)));block.append(node('small','',new Date(o.createdAt).toLocaleString('vi-VN')));id.append(block);const status=node('td');status.append(node('span','badge '+o.status,labels[o.status]||o.status));tr.append(id,node('td','',o.customerName),status,node('td','',o.status==='Accepted'?money(o.totalVnd):'—'),node('td','',o.reason));$('order-rows').append(tr);}
 if(!orders.length){const tr=node('tr');const td=node('td','empty','Không có đơn phù hợp. Thử thay đổi bộ lọc hoặc tạo đơn từ danh mục sản phẩm.');td.colSpan=5;tr.append(td);$('order-rows').append(tr);}
}
function orderPaging(busy=false){$('orders-prev').disabled=busy||orderPage<=1;$('orders-next').disabled=busy||orderPage*orderSize>=orderTotal;}
async function loadOrders(){
 const request=++orderRequest;orderPaging(true);
 const query=new URLSearchParams({q:orderQuery,status:orderStatus,page:String(orderPage),pageSize:String(orderSize)});
 try{const result=await api('/orders/search?'+query);if(request!==orderRequest)return;orders=result.items;orderTotal=result.total;orderTotalAll=result.totalAll;const last=Math.max(1,Math.ceil(orderTotal/orderSize));if(orderPage>last){orderPage=last;return await loadOrders();}renderOrders();}
 finally{if(request===orderRequest)orderPaging();}
}
async function applyOrderFilters(){orderPage=1;orderQuery=$('order-query').value.trim();orderStatus=$('order-status').value;orderSize=Number($('order-size').value);try{await loadOrders();}catch(error){notice(error.message,true);}}
async function refresh(quiet=false){if(refreshing||!currentUser)return;const epoch=authEpoch;refreshing=true;try{const result=await Promise.allSettled([api('/products'),loadOrders()]);if(epoch!==authEpoch)return;if(result[0].status==='fulfilled'){products=result[0].value;renderProducts();renderCart();}const failed=result.find(r=>r.status==='rejected');$('connection').textContent=failed?'● Kết nối tạm gián đoạn':'● Dữ liệu đã đồng bộ';if(failed&&!quiet)notice(failed.reason.message,true);}finally{refreshing=false;}}
function historyPaging(busy=false){$('history-prev').disabled=busy||historyPage<=1;$('history-next').disabled=busy||historyPage*5>=historyTotal;}
async function openHistory(product){historyProduct=product;historyPage=1;historyTotal=0;$('history-product').textContent=product.name+' · '+product.sku;if(!$('history-dialog').open)$('history-dialog').showModal();await loadHistory();}
async function loadHistory(){
 const request=++historyRequest;historyPaging(true);$('history-rows').replaceChildren();$('history-page').textContent='';$('history-message').textContent='Đang tải lịch sử…';
 try{const result=await api(`/products/${historyProduct.id}/movements?page=${historyPage}&pageSize=5`);if(request!==historyRequest)return;historyTotal=result.total;$('history-message').textContent=`${historyTotal} biến động · Dữ liệu từ lịch sử nhập/trừ kho`;$('history-page').textContent=`Trang ${historyPage} / ${Math.max(1,Math.ceil(historyTotal/5))}`;
 for(const m of result.items){const row=node('tr');const change=node('td');change.append(node('span','badge '+(m.delta<0?'out':''),(m.delta>0?'+':'')+m.delta));const reason=m.reason==='Initial stock'?'Tồn ban đầu':m.reason==='Order accepted'?'Trừ kho khi chấp nhận đơn':m.reason;const order=node('td');if(m.orderId)order.append(button('#'+m.orderId.slice(0,8).toUpperCase(),'text-button',()=>{$('history-dialog').close();showOrder(m.orderId);}));else order.textContent='—';row.append(node('td','',new Date(m.createdAt).toLocaleString('vi-VN')),change,node('td','',reason),order);$('history-rows').append(row);}
 if(!result.items.length)$('history-message').textContent='Chưa có biến động tồn kho.';
 }catch(error){if(request===historyRequest)$('history-message').textContent=error.message;}finally{if(request===historyRequest)historyPaging();}
}
function switchView(view){$('products-view').hidden=view!=='products';$('orders-view').hidden=view!=='orders';$('new-product').hidden=view!=='products'||!canCatalog();$('page-title').textContent=$('crumb').textContent=view==='products'?'Sản phẩm & tồn kho':'Đơn hàng';$('subtitle').textContent=view==='products'?'Theo dõi hàng hóa, quản lý số lượng và tạo đơn hàng.':'Theo dõi kết quả xử lý và trạng thái của từng đơn hàng.';document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));}
function openStock(p){adjusting=p;$('stock-form').reset();$('stock-form').querySelector('.form-error').textContent='';$('stock-product').textContent=`${p.name} · ${p.sku} · Hiện có ${p.stock}`;$('stock-dialog').showModal();}
async function showOrder(id){try{const o=await api('/orders/'+id);$('order-detail').replaceChildren();for(const[k,v]of [['Mã đơn',o.id],['Khách hàng',o.customerName],['Trạng thái',labels[o.status]],['Ghi chú',o.reason]]){const line=node('div','detail-line');line.append(node('span','',k),node('strong','',v));$('order-detail').append(line);}for(const item of o.requestedItems){const product=o.lines.find(p=>p.productId===item.productId)||products.find(p=>p.id===item.productId);const line=node('div','detail-line');line.append(node('span','',product?.name||item.productId),node('span','',`× ${item.quantity}`));$('order-detail').append(line);}if(o.status==='Accepted'){const line=node('div','detail-line');line.append(node('strong','','Tổng tiền'),node('strong','',money(o.totalVnd)));$('order-detail').append(line);}if(!$('order-dialog').open)$('order-dialog').showModal();}catch(error){notice(error.message,true);}}
function openEdit(product){editing=product;$('edit-form').reset();$('edit-sku').textContent='SKU: '+product.sku;$('edit-name').value=product.name;$('edit-price').value=product.priceVnd;$('edit-active').checked=product.isActive;$('edit-form').querySelector('.form-error').textContent='';$('edit-dialog').showModal();}
$('submit-order').onclick=()=>{
 if(submitting||!canSell())return;if(pendingSubmission){sendOrder();return;}
 const invalid=[...$('cart-items').querySelectorAll('input')].find(input=>!input.checkValidity());if(invalid){invalid.reportValidity();return;}
 const customerName=$('customer').value.trim();if(customerName.length<2){notice('Tên khách hàng cần ít nhất 2 ký tự.',true);$('customer').focus();return;}if(!cart.size)return;
 for(const [id] of cart){const p=products.find(p=>p.id===id);if(!p||!p.isActive){notice('Giỏ có sản phẩm ngừng kinh doanh hoặc không còn tồn tại. Hãy xóa sản phẩm đó.',true);return;}}
 confirmation={customerName,items:[...cart].map(([productId,quantity])=>({productId,quantity}))};$('confirm-detail').replaceChildren();
 const customer=node('p','', 'Khách hàng: '+customerName);$('confirm-detail').append(customer);let total=0;
 for(const item of confirmation.items){const product=products.find(p=>p.id===item.productId);const line=node('div','detail-line');line.append(node('span','',product.name+' × '+item.quantity),node('strong','',money(product.priceVnd*item.quantity)));$('confirm-detail').append(line);total+=product.priceVnd*item.quantity;}
 $('confirm-detail').append(node('p','', 'Tạm tính: '+money(total)));$('confirm-error').textContent='';$('confirm-dialog').showModal();
};
$('confirm-submit').onclick=async()=>{
 if(submitting||!confirmation)return;
 const candidate={key:crypto.randomUUID(),body:confirmation};
 try{draftStorage.savePending(candidate);}catch{$('confirm-error').textContent='Không lưu được yêu cầu an toàn. Kiểm tra quyền lưu trữ trước khi gửi.';return;}
 pendingSubmission=candidate;confirmation=null;$('confirm-dialog').close();await sendOrder();
};
async function sendOrder(){
 if(submitting||!pendingSubmission)return;submitting=true;const epoch=authEpoch;const request=pendingSubmission;renderCart();renderProducts();
 try{const order=await api('/orders',{method:'POST',headers:{'Idempotency-Key':request.key},body:JSON.stringify(request.body)});if(epoch!==authEpoch)return;
 draftStorage.clearPending();pendingSubmission=null;cart.clear();saveDraft();orderPage=1;orderQuery='';orderStatus='';$('order-query').value='';$('order-status').value='';
 notice(`${labels[order.status]} · #${order.id.slice(0,8).toUpperCase()}. ${order.reason}`,order.status==='Rejected');await refresh(true);await loadOrders();switchView('orders');
 }catch(error){if(epoch!==authEpoch)return;if(error.status===400||error.status===409){draftStorage.clearPending();pendingSubmission=null;notice(error.message,true);}else notice(error.message+' Yêu cầu được giữ nguyên; bấm thử lại để tránh tạo trùng.',true);
 }finally{submitting=false;if(currentUser){renderCart();renderProducts();}}
}
$('edit-form').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget;const submit=form.querySelector('button.primary');submit.disabled=true;try{
 await api('/products/'+editing.id,{method:'PATCH',body:JSON.stringify({name:$('edit-name').value,priceVnd:Number($('edit-price').value),isActive:$('edit-active').checked,version:editing.version})});$('edit-dialog').close();notice('Đã cập nhật sản phẩm.');await refresh();
 }catch(error){form.querySelector('.form-error').textContent=error.message;}finally{submit.disabled=false;}};
$('new-product').onclick=()=>{$('product-form').reset();$('product-form').querySelector('.form-error').textContent='';$('product-dialog').showModal();};
$('product-form').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget;const submit=form.querySelector('button.primary');submit.disabled=true;const values=Object.fromEntries(new FormData(form));try{await api('/products',{method:'POST',body:JSON.stringify({...values,priceVnd:Number(values.priceVnd),initialStock:Number(values.initialStock)})});$('product-dialog').close();notice('Đã thêm sản phẩm.');await refresh();}catch(error){form.querySelector('.form-error').textContent=error.message;}finally{submit.disabled=false;}};
$('stock-form').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget;const submit=form.querySelector('button.primary');const values=Object.fromEntries(new FormData(form));if(Number(values.delta)===0){form.querySelector('.form-error').textContent='Số lượng thay đổi phải khác 0.';return;}submit.disabled=true;try{await api(`/products/${adjusting.id}/stock`,{method:'PATCH',body:JSON.stringify({delta:Number(values.delta),version:adjusting.version,reason:values.reason})});$('stock-dialog').close();notice('Đã cập nhật tồn kho.');await refresh();}catch(error){form.querySelector('.form-error').textContent=error.message;await refresh(true);adjusting=products.find(p=>p.id===adjusting.id)||adjusting;$('stock-product').textContent=`${adjusting.name} · ${adjusting.sku} · Hiện có ${adjusting.stock}`;}finally{submit.disabled=false;}};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>switchView(b.dataset.view));$('search').oninput=()=>{productPage=1;renderProducts();};$('refresh').onclick=()=>refresh();$('refresh-orders').onclick=()=>refresh();
$('customer').oninput=saveDraft;
$('products-prev').onclick=()=>{productPage--;renderProducts();};$('products-next').onclick=()=>{productPage++;renderProducts();};
$('login-form').onsubmit=async event=>{event.preventDefault();$('login-submit').disabled=true;$('login-error').textContent='';try{csrfToken=(await api('/auth/csrf')).token;const user=await api('/auth/login',{method:'POST',body:JSON.stringify({username:$('username').value,password:$('password').value})});await enterApp(user);}catch(error){$('login-error').textContent=error.message;}finally{$('login-submit').disabled=false;}};
$('logout').onclick=async()=>{if(submitting)return;try{await api('/auth/logout',{method:'POST',body:'{}'});showLogin();}catch(error){notice(error.message,true);}};
async function start(){try{const user=await api('/auth/me');await enterApp(user);}catch(error){showLogin(error.status===401?'':error.message);}}
start();setInterval(()=>{if(currentUser&&!document.hidden&&!submitting&&!document.querySelector('dialog[open]')&&!document.activeElement.matches('input,select'))refresh(true);},5000);

$('order-filters').onsubmit=event=>{event.preventDefault();applyOrderFilters();};
$('clear-filters').onclick=()=>{$('order-filters').reset();applyOrderFilters();};
$('orders-prev').onclick=async()=>{orderPage=Math.max(1,orderPage-1);try{await loadOrders();}catch(error){notice(error.message,true);}};
$('orders-next').onclick=async()=>{orderPage++;try{await loadOrders();}catch(error){notice(error.message,true);}};
$('history-prev').onclick=()=>{historyPage=Math.max(1,historyPage-1);loadHistory();};
$('history-next').onclick=()=>{historyPage++;loadHistory();};
