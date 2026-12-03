#!/usr/bin/env python3
"""Real REST -> gRPC -> independent SQLite integration tests. No external Python packages."""
import concurrent.futures, json, os, socket, sqlite3, subprocess, tempfile, time, uuid
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
ROOT=Path(__file__).resolve().parents[1]
checks=0

def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1',0));return s.getsockname()[1]

def check(condition,message):
    global checks
    assert condition,message
    checks+=1;print(f'PASS {checks:02d}: {message}',flush=True)

with tempfile.TemporaryDirectory(prefix='stockflow-test-') as temp:
    data=Path(temp);processes={};logs={}
    port,grpc,health=free_port(),free_port(),free_port()
    base=f'http://localhost:{port}'
    def start(name):
        folder=ROOT/'src'/name
        env={**os.environ,'DataDirectory':str(data/name),'Logging__LogLevel__Default':'Warning','Logging__LogLevel__Microsoft.AspNetCore':'Warning'}
        if name=='Inventory.Service':env.update(GrpcPort=str(grpc),HealthPort=str(health),SeedDemo='true')
        else:env.update(Port=str(port),InventoryUrl=f'http://localhost:{grpc}')
        log=open(data/(name+'.log'),'a');logs[name]=log
        processes[name]=subprocess.Popen(['dotnet',str(folder/f'bin/Debug/net10.0/{name}.dll')],cwd=folder,env=env,stdout=log,stderr=subprocess.STDOUT)
    def stop(name):
        p=processes.pop(name,None)
        if p:
            p.terminate()
            try:p.wait(timeout=8)
            except subprocess.TimeoutExpired:p.kill();p.wait()
        if name in logs:logs.pop(name).close()
    def request(path,method='GET',body=None,key=None,origin=None):
        headers={'Content-Type':'application/json'}
        if key:headers['Idempotency-Key']=key
        if origin:headers['Origin']=origin
        req=Request(base+path,data=None if body is None else json.dumps(body).encode(),method=method,headers=headers)
        try:
            with urlopen(req,timeout=15) as res:raw=res.read();return res.status,json.loads(raw) if raw else None
        except HTTPError as e:
            raw=e.read()
            try:value=json.loads(raw)
            except ValueError:value=raw.decode()
            return e.code,value
    def wait_ready():
        deadline=time.monotonic()+30
        while time.monotonic()<deadline:
            try:
                if request('/health/ready')[0]==200:return
            except (URLError,TimeoutError,ConnectionError):pass
            time.sleep(.2)
        raise AssertionError('Services did not become ready')
    def products():return request('/products')[1]
    def stock(id):return next(p for p in products() if p['id']==id)['stock']
    def create_product(sku,quantity):
        status,p=request('/products','POST',{'sku':sku,'name':'Test '+sku,'priceVnd':10000,'initialStock':quantity})
        assert status==201,(status,p)
        return p
    def order(items,key=None,customer='Khách kiểm thử'):
        return request('/orders','POST',{'customerName':customer,'items':[{'productId':id,'quantity':qty} for id,qty in items]},key or str(uuid.uuid4()))
    def terminal(id):
        deadline=time.monotonic()+20
        while time.monotonic()<deadline:
            result=request('/orders/'+id)[1]
            if result['status']!='Pending':return result
            time.sleep(.25)
        raise AssertionError('Pending order did not recover')
    try:
        start('Inventory.Service');start('Orders.Service');wait_ready()
        check(len(products())==6,'Demo products available through real gRPC')
        p=create_product('TEST-A',10);q=create_product('TEST-B',0)
        key=str(uuid.uuid4());status,accepted=order([(p['id'],3)],key)
        accepted=terminal(accepted['id'])
        check(status in (201,202) and accepted['status']=='Accepted' and accepted['totalVnd']==30000 and stock(p['id'])==7,'Accepted order deducts stock and snapshots authoritative price')
        status,repeat=order([(p['id'],3)],key)
        check(status==200 and repeat['id']==accepted['id'] and stock(p['id'])==7,'Idempotent REST retry returns same order without another deduction')
        check(order([(p['id'],2)],key)[0]==409,'Same idempotency key with different contents is rejected')
        _,rejected=order([(p['id'],8)])
        check(terminal(rejected['id'])['status']=='Rejected' and stock(p['id'])==7,'Insufficient stock rejects order without stock change')
        _,multi=order([(p['id'],2),(q['id'],1)])
        check(terminal(multi['id'])['status']=='Rejected' and stock(p['id'])==7,'Multi-item deduction is all or nothing')
        check(order([(p['id'],0)])[0]==400 and order([(p['id'],-1)])[0]==400,'Zero and negative quantities rejected')
        check(order([(p['id'],1),(p['id'],1)])[0]==400,'Duplicate order lines rejected')
        check(request('/orders','POST',{'customerName':'Test','items':[{'productId':p['id'],'quantity':1}]})[0]==400,'Idempotency key required')
        check(request('/orders/'+str(uuid.uuid4()))[0]==404,'Unknown order returns 404')
        check(request('/products','POST',{'sku':'TEST-A','name':'Duplicate','priceVnd':1,'initialStock':0})[0]==409,'Duplicate SKU rejected')
        check(request('/products','POST',{'sku':'TEST-X','name':'Invalid','priceVnd':-1,'initialStock':1})[0]==400,'Negative product price rejected')
        current=next(x for x in products() if x['id']==p['id'])
        path='/products/'+p['id']+'/stock'
        body={'delta':5,'version':current['version'],'reason':'Nhập bổ sung'}
        status,updated=request(path,'PATCH',body)
        check(status==200 and updated['stock']==12,'Manual stock adjustment succeeds with current version')
        check(request(path,'PATCH',body)[0]==409 and stock(p['id'])==12,'Stale adjustment rejected to prevent lost updates')
        check(request(path,'PATCH',{'delta':-13,'version':updated['version'],'reason':'Invalid correction'})[0]==409,'Manual stock adjustment cannot make stock negative')
        check(request('/products','POST',{},origin='https://untrusted.example')[0]==403,'Cross-origin browser writes rejected')
        race=create_product('TEST-RACE',5)
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
            responses=list(pool.map(lambda _:order([(race['id'],1)]),range(12)))
        outcomes=[terminal(r[1]['id'])['status'] for r in responses]
        check(outcomes.count('Accepted')==5 and outcomes.count('Rejected')==7 and stock(race['id'])==0,'12 concurrent orders competing for 5 items accept exactly 5; no overselling')
        same=create_product('TEST-SAME',10);same_key=str(uuid.uuid4())
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
            responses=list(pool.map(lambda _:order([(same['id'],2)],same_key),range(6)))
        ids={r[1]['id'] for r in responses};terminal(next(iter(ids)))
        check(len(ids)==1 and stock(same['id'])==8,'6 concurrent retries of the same request create one order and one deduction')
        # Simulate crash boundary: inventory committed, order status write not persisted.
        stop('Orders.Service')
        orders_db=data/'Orders.Service/orders.db';inventory_db=data/'Inventory.Service/inventory.db'
        with sqlite3.connect(orders_db) as db:
            db.execute("UPDATE Orders SET Status='Pending',NextAttemptAt=0,ResultJson='[]' WHERE Id=?",(accepted['id'],))
        start('Orders.Service');wait_ready();recovered=terminal(accepted['id'])
        check(recovered['status']=='Accepted' and stock(p['id'])==12,'Recovery after inventory commit reuses receipt, without double deduction')
        offline=create_product('TEST-OFFLINE',4)
        stop('Inventory.Service')
        status,pending=order([(offline['id'],2)])
        check(status==202 and pending['status']=='Pending','Inventory outage preserves order as Pending instead of false rejection')
        start('Inventory.Service');wait_ready();recovered=terminal(pending['id'])
        check(recovered['status']=='Accepted' and stock(offline['id'])==2,'Pending order automatically completes after Inventory restarts')
        stop('Orders.Service');stop('Inventory.Service');start('Inventory.Service');start('Orders.Service');wait_ready()
        check(request('/orders/'+pending['id'])[1]['status']=='Accepted' and stock(offline['id'])==2,'Orders and inventory persist across both service restarts')
        with sqlite3.connect(inventory_db) as db:
            inventory_tables={r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            receipts=db.execute('SELECT COUNT(*) FROM Deductions WHERE OrderId=?',(pending['id'],)).fetchone()[0]
            movements=db.execute('SELECT COUNT(*) FROM StockMovements WHERE OrderId=?',(pending['id'],)).fetchone()[0]
        with sqlite3.connect(orders_db) as db:order_tables={r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        check(receipts==1 and movements==1,'Recovered order has exactly one inventory receipt and one stock movement')
        check('Orders' not in inventory_tables and 'Products' not in order_tables and 'Orders' in order_tables and 'Products' in inventory_tables,'Order DB and Inventory DB physically separate with no shared business tables')
        # Search must query the database, not just filter the original last-100 response.
        customer='Nhóm tra cứu %_Ánh'
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
            extra=list(pool.map(lambda _:order([(q['id'],1)],customer=customer),range(105)))
        extra_ids={r[1]['id'] for r in extra}
        for id in extra_ids:terminal(id)
        def search(**values):return request('/orders/search?'+urlencode(values))
        status,page1=search(q='nhóm TRA CỨU %_ánh',status='Rejected',page=1,pageSize=10)
        page2=search(q=customer,status='Rejected',page=2,pageSize=10)[1]
        check(status==200 and page1['total']==105 and len(page1['items'])==10,'Unicode case-insensitive literal search finds all 105 matching orders, including beyond legacy 100 limit')
        check(not({o['id'] for o in page1['items']}&{o['id'] for o in page2['items']}),'Adjacent order pages have no duplicates with deterministic ordering')
        last=search(q=customer,page=11,pageSize=10)[1]
        check(len(last['items'])==5 and last['total']==105 and last['totalAll']>105,'Last page and filtered versus overall totals are correct')
        check(search(q=customer,status='Accepted')[1]['total']==0,'Customer and status filters combine correctly')
        by_id=search(q=accepted['id'])[1]
        check(by_id['total']==1 and by_id['items'][0]['id']==accepted['id'],'Search can retrieve an older order by full ID')
        check(search(q="' OR 1=1 --")[1]['total']==0 and search(q='%_')[1]['total']==105,'Search treats SQL-like and wildcard text literally')
        check(search(q=customer,page=999)[1]['items']==[],'Out-of-range page returns empty items while preserving total')
        check(all(search(**v)[0]==400 for v in [{'page':0},{'page':-1},{'pageSize':101},{'status':'Deleted'},{'q':'x'*101}]),'Invalid order filters and page bounds return 400')
        history_path='/products/'+p['id']+'/movements'
        status,history=request(history_path)
        check(status==200 and history['total']==3 and sorted(m['delta'] for m in history['items'])==[-3,5,10],'Inventory history exposes initial stock, deduction and manual adjustment exactly once')
        check(any(m['orderId']==accepted['id'] and m['delta']==-3 for m in history['items']) and any(m['reason']=='Nhập bổ sung' for m in history['items']),'Stock history preserves order reference and manual adjustment reason')
        h1=request(history_path+'?page=1&pageSize=1')[1];h2=request(history_path+'?page=2&pageSize=1')[1]
        check(h1['total']==3 and len(h1['items'])==1 and h1['items'][0]['id']!=h2['items'][0]['id'],'Stock history pagination returns distinct rows and full total')
        check(request('/products/'+q['id']+'/movements')[1]['total']==1,'Rejected orders do not create stock movements')
        check(request('/products/'+str(uuid.uuid4())+'/movements')[0]==404 and request(history_path+'?page=0')[0]==400 and request(history_path+'?pageSize=101')[0]==400,'Inventory validates history product ID and paging through gRPC')
        print(f'\nALL {checks} INTEGRATION CHECKS PASSED',flush=True)
    except Exception:
        for path in data.glob('*.log'):
            print('\nLOG',path.name,'\n',path.read_text()[-6000:])
        raise
    finally:
        for name in list(processes):stop(name)
