import { Component, proxy, onMounted, onWillUnmount } from '@odoo/owl';
import { registry } from '@web/core/registry';
import { useService } from '@web/core/utils/hooks';

class RegisterNetwork extends Component {
 static template='pos_offline_monitor.Network';
 setup(){
  this.orm=useService('orm');
  this.state=proxy({registers:[],packets:[],error:'',updated:'',loading:true,zoom:1,panX:0,panY:0,period:'today',dateFrom:'',dateTo:'',receiptCount:0,totals:[],periodLabel:'',arriving:false});
  this.deliveries=[];this.packetID=0;this.packetTimers=new Set();
  this.autoFit=true;
  this.previous=new Map();this.positions=JSON.parse(localStorage.getItem('retail.network.positions')||'{}');
  this.refresh=async()=>{
   if(this.refreshing||this.dragging)return;
   this.refreshing=true;
   try{
    if(this.state.period==='custom'&&(!this.state.dateFrom||!this.state.dateTo))return;
    const data=await this.orm.call('pos.config','retail_network_snapshot',[],{period:this.state.period,date_from:this.state.dateFrom||null,date_to:this.state.dateTo||null});
    if(this.dragging)return;
    const columns=Math.max(1,Math.ceil(Math.sqrt(data.registers.length*1.3)));
    this.state.registers=data.registers.map((r,i)=>({...r,x:this.positions[r.id]?.x??(50+(i%columns)*240),y:this.positions[r.id]?.y??(300+Math.floor(i/columns)*240),pulse:this.previous.has(r.id)&&this.previous.get(r.id)<r.receipt_count,delivery:r.receipt_count}));
    this.updateBounds();
    for(const register of data.registers){
     if(this.previous.has(register.id)){
      const count=Math.max(0,register.receipt_count-this.previous.get(register.id));
      if(count)this.deliveries.push({registerID:register.id,remaining:count});
     }
    }
    data.registers.forEach(r=>this.previous.set(r.id,r.receipt_count));
    this.state.receiptCount=data.receipt_count;this.state.totals=data.totals;this.state.periodLabel=data.period_label;
    this.state.updated=data.server_time;this.state.error='';
    if(this.autoFit)requestAnimationFrame(()=>this.fit());
   }catch{this.state.error='Не удалось обновить состояние сети';}finally{this.state.loading=false;this.refreshing=false;}
  };
  onMounted(()=>{this.refresh();this.timer=setInterval(this.refresh,5000);this.deliveryTimer=setInterval(()=>this.launchPacket(),450);});
  onWillUnmount(()=>{this.endDrag?.();clearInterval(this.timer);clearInterval(this.deliveryTimer);for(const timer of this.packetTimers)clearTimeout(timer);});
 }
 later(callback,delay){const timer=setTimeout(()=>{this.packetTimers.delete(timer);callback();},delay);this.packetTimers.add(timer);}
 launchPacket(){
  if(this.dragging||!this.deliveries.length)return;
  const delivery=this.deliveries[0];
  const register=this.state.registers.find(r=>r.id===delivery.registerID);
  if(!register){this.deliveries.shift();return;}
  if(--delivery.remaining===0)this.deliveries.shift();
  const id=++this.packetID;
  this.state.packets.push({id,x:register.x,y:register.y});
  this.later(()=>{this.state.arriving=true;},1800);
  this.later(()=>{this.state.packets=this.state.packets.filter(p=>p.id!==id);if(!this.state.packets.length)this.state.arriving=false;},2500);
 }
 updateBounds(){this.layoutBounds={width:Math.max(1000,...this.state.registers.map(r=>r.x+260)),height:Math.max(680,...this.state.registers.map(r=>r.y+250))};}
 get bounds(){return this.layoutBounds||{width:1000,height:680};}
 changePeriodField(field,event){
  this.state[field]=event.target.value;
  if(this.state.period==='custom'&&(!this.state.dateFrom||!this.state.dateTo))return;
  if(this.state.period==='custom'&&this.state.dateFrom>this.state.dateTo){this.state.error='Начало периода должно быть раньше окончания';return;}
  this.refresh();
 }
 get serverX(){return this.bounds.width/2;}
 path(r){return this.deliveryPath(r);}
 deliveryPath(r){return `M ${r.x+105} ${r.y} C ${r.x+105} ${r.y-70}, ${this.serverX} 250, ${this.serverX} 210`;}
 deliveryStyle(r){return `offset-path:path('${this.deliveryPath(r)}');offset-rotate:0deg`;}
 viewport(){return document.querySelector('.retail-network__viewport');}
 fit(){
  const el=this.viewport();if(!el)return;
  const b=this.bounds;
  this.state.zoom=Math.min(1,(el.clientWidth-32)/b.width,(el.clientHeight-32)/b.height);
  this.state.panX=(el.clientWidth-b.width*this.state.zoom)/2;
  this.state.panY=(el.clientHeight-b.height*this.state.zoom)/2;
  this.autoFit=false;
 }
 zoom(factor,x,y){
  const el=this.viewport();if(!el)return;
  x=x??el.clientWidth/2;y=y??el.clientHeight/2;
  const old=this.state.zoom,next=Math.max(.02,Math.min(2.5,old*factor));
  this.state.panX=x-(x-this.state.panX)*next/old;
  this.state.panY=y-(y-this.state.panY)*next/old;
  this.state.zoom=next;this.autoFit=false;
 }
 wheel(e){e.preventDefault();const box=e.currentTarget.getBoundingClientRect();this.zoom(Math.exp(-e.deltaY*.0015),e.clientX-box.left,e.clientY-box.top);}
 pan(e){
  if(e.target.closest('article,button'))return;
  const el=e.currentTarget;el.setPointerCapture(e.pointerId);
  const start={x:e.clientX,y:e.clientY,px:this.state.panX,py:this.state.panY};
  const canvas=el.querySelector('.retail-network__canvas');
  let x=start.px,y=start.py;
  this.drag(el,e,ev=>{x=start.px+ev.clientX-start.x;y=start.py+ev.clientY-start.y;},()=>{
   canvas.style.transform=`translate(${x}px,${y}px) scale(${this.state.zoom})`;
  },()=>{this.state.panX=x;this.state.panY=y;});
 }
 move(r,event){
  event.stopPropagation();
  const el=event.currentTarget;el.setPointerCapture(event.pointerId);
  const start={x:event.clientX,y:event.clientY,rx:r.x,ry:r.y};
  const edge=el.parentElement.querySelector(`[data-register-edge="${r.id}"]`);
  let x=r.x,y=r.y;
  el.style.willChange='transform';
  this.drag(el,event,e=>{x=Math.max(10,start.rx+(e.clientX-start.x)/this.state.zoom);y=Math.max(200,start.ry+(e.clientY-start.y)/this.state.zoom);},()=>{
   el.style.transform=`translate(${x-start.rx}px,${y-start.ry}px)`;
   edge?.setAttribute('d',this.path({x,y}));
  },()=>{
   el.style.transform='';el.style.willChange='';r.x=x;r.y=y;
   this.positions[r.id]={x,y};this.updateBounds();
   localStorage.setItem('retail.network.positions',JSON.stringify(this.positions));
  });
 }
 drag(el,event,read,paint,commit){
  this.dragging=true;let frame=0;
  el.onpointermove=e=>{e.stopPropagation();read(e);if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});};
  const end=()=>{
   if(!this.dragging)return;
   cancelAnimationFrame(frame);paint();this.dragging=false;
   el.onpointermove=null;el.onpointerup=null;el.onpointercancel=null;el.onlostpointercapture=null;
   this.endDrag=null;commit();
  };
  this.endDrag=end;el.onpointerup=end;el.onpointercancel=end;el.onlostpointercapture=end;
 }
 reset(){this.positions={};this.autoFit=true;localStorage.removeItem('retail.network.positions');this.refresh();}
}
registry.category('actions').add('pos_offline_monitor.network',RegisterNetwork);
