import React,{useEffect,useState} from "react";
import{createRoot}from"react-dom/client";
import"./style.css";
const API="http://localhost:8000";
function App(){
 const[token,setToken]=useState(localStorage.token||""); const[me,setMe]=useState(null);
 const[loads,setLoads]=useState([]); const[email,setEmail]=useState("broker@loadflow.demo");
 const[password,setPassword]=useState("Demo123!"); const[search,setSearch]=useState("");
 const headers={Authorization:`Bearer ${token}`,"Content-Type":"application/json"};
 async function login(e){e.preventDefault();let r=await fetch(API+"/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});let d=await r.json();if(d.access_token){localStorage.token=d.access_token;setToken(d.access_token)}else alert(d.detail)}
 async function loadData(){let u=await fetch(API+"/me",{headers}).then(r=>r.json());setMe(u);let l=await fetch(API+"/loads?search="+encodeURIComponent(search),{headers}).then(r=>r.json());setLoads(l)}
 useEffect(()=>{if(token)loadData()},[token]);
 if(!token)return <div className="login"><div className="card"><h1>🚚 LoadFlow</h1><p>Freight Brokerage Operations Suite</p><form onSubmit={login}><input value={email} onChange={e=>setEmail(e.target.value)}/><input type="password" value={password} onChange={e=>setPassword(e.target.value)}/><button>Sign in</button></form><div className="demo"><b>Demo accounts</b>{["broker","carrier","shipper"].map(x=><button key={x} onClick={()=>setEmail(`${x}@loadflow.demo`)}>{x}</button>)}<small>Password: Demo123!</small></div></div></div>;
 return <><header><h2>LoadFlow</h2><span>{me?.account_type} · {me?.email}</span><button onClick={()=>{localStorage.clear();location.reload()}}>Logout</button></header><main><section className="hero"><div><small>OPERATIONS CONTROL CENTER</small><h1>{me?.account_type} Dashboard</h1><p>Secure, scoped freight operations and shipment visibility.</p></div><div className="stat"><b>{loads.length}</b><span>Visible loads</span></div><div className="stat"><b>{loads.filter(x=>x.compliance_flag).length}</b><span>Compliance alerts</span></div></section><section className="panel"><div className="toolbar"><h2>Load Board</h2><input placeholder="Search reference, origin, destination" value={search} onChange={e=>setSearch(e.target.value)}/><button onClick={loadData}>Search</button></div><div className="grid">{loads.map(l=><article key={l.id} className="load"><div><b>{l.reference_number}</b><span className={"badge "+(l.compliance_flag?"danger":"")}>{l.current_state}</span></div><h3>{l.origin} → {l.destination}</h3><p>{l.equipment_type} · {l.commodity_type}</p>{l.compliance_flag&&<p className="alert">⚠ {l.compliance_reasons}</p>}</article>)}</div></section></main></>
}createRoot(document.getElementById("root")).render(<App/>);
