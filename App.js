import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { listenCollection, saveDoc, deleteDocument } from "./firebase";

// ═══════════════════════════════════════════════════════════════
// PALETA
// ═══════════════════════════════════════════════════════════════
const C = {
  bg: "#F0F2F7", surface: "#FFFFFF",
  navy: "#1B2B5E", navyHover: "#253578",
  amber: "#C97B1A", amberLight: "#F0A429",
  slate: "#4A5568", slateLight: "#8898AA",
  border: "#DDE3EE",
  success: "#1E7E45", successBg: "#E9F7EF",
  danger: "#B03030",  dangerBg:  "#FDECEA",
  warn:   "#956D10",  warnBg:    "#FEF8E7",
  info:   "#2563A8",  infoBg:    "#EBF3FF",
  purple: "#5B3FA6",  purpleBg:  "#F0EBFF",
};

// ═══════════════════════════════════════════════════════════════
// USUARIOS BASE
// ═══════════════════════════════════════════════════════════════
const USERS_BASE = [
  { id: "admin1", name: "Julio Gutierrez",    role: "Admin",    avatar: "JG" },
  { id: "admin2", name: "Beatriz Moreno",     role: "Admin",    avatar: "BM" },
  { id: "admin3", name: "Edgar Roldan",       role: "Admin",    avatar: "ER" },
  { id: "cont1",  name: "Adriana Mendiola",   role: "Contador", avatar: "AM" },
  { id: "cont2",  name: "David Ramales",      role: "Contador", avatar: "DR" },
  { id: "aux1",   name: "Santiago Gutierrez", role: "Auxiliar", avatar: "SG" },
];

// Referencia mutable global para que helpers (userName, Avatar) siempre tengan la lista actualizada
let USERS_LIVE = [...USERS_BASE];

const ROLE_COLORS = {
  Admin:    { bg: C.purpleBg, text: C.purple },
  Contador: { bg: C.infoBg,   text: C.info   },
  Auxiliar: { bg: C.warnBg,   text: C.warn   },
};

const PERMS = {
  Admin:    { canCreate:true, canEdit:true,  canDelete:true,  canAuthorize:true,  canReview:true  },
  Contador: { canCreate:true, canEdit:true,  canDelete:false, canAuthorize:false, canReview:true  },
  Auxiliar: { canCreate:true, canEdit:false, canDelete:false, canAuthorize:false, canReview:false },
};

// ═══════════════════════════════════════════════════════════════
// DATOS DE EJEMPLO (solo se cargan la primera vez si Firestore está vacío)
// ═══════════════════════════════════════════════════════════════
const SEED_CLIENTES = [
  { id:"c1", nombre:"Constructora del Norte SA de CV", rfc:"CNO920301AB2", regimen:"General de Ley",    contacto:"Ing. Martínez", tel:"811-234-5678", email:"conta@cnorte.mx",  estado:"Activo", creadoPor:"admin1" },
  { id:"c2", nombre:"Servicios Médicos Guadalupe SC",  rfc:"SMG150812HJ7", regimen:"Personas Morales", contacto:"Dra. Reyes",     tel:"333-987-6543", email:"admin@smg.mx",     estado:"Activo", creadoPor:"cont1"  },
  { id:"c3", nombre:"Carlos Pérez López",              rfc:"PELC780404MN3", regimen:"RIF",             contacto:"Carlos Pérez",   tel:"55-5555-1234", email:"cperez@gmail.com", estado:"Activo", creadoPor:"cont2"  },
];

const SEED_TAREAS = [
  { id:"t1", clienteId:"c1", titulo:"Declaración mensual Mayo 2026",  tipo:"Declaración",  vencimiento:"2026-06-17", estado:"Pendiente",   notas:"ISR e IVA. Revisar retenciones.", asignadoA:"cont1", revisadoPor:null,   autorizadoPor:null,   creadoPor:"admin1", creadoEn:"2026-06-01" },
  { id:"t2", clienteId:"c2", titulo:"Pólizas contables Mayo 2026",    tipo:"Pólizas",      vencimiento:"2026-06-12", estado:"En proceso",  notas:"Importar CFDIs proveedores.",     asignadoA:"aux1",  revisadoPor:null,   autorizadoPor:null,   creadoPor:"cont1",  creadoEn:"2026-06-02" },
  { id:"t3", clienteId:"c1", titulo:"Conciliación bancaria BANAMEX",  tipo:"Conciliación", vencimiento:"2026-06-10", estado:"Urgente",     notas:"Estado de cuenta pendiente.",     asignadoA:"aux1",  revisadoPor:"cont2",autorizadoPor:null,   creadoPor:"admin1", creadoEn:"2026-06-03" },
  { id:"t4", clienteId:"c3", titulo:"Declaración anual 2025",         tipo:"Declaración",  vencimiento:"2026-04-30", estado:"Completado",  notas:"Presentada con saldo a favor.",   asignadoA:"cont2", revisadoPor:"cont1",autorizadoPor:"admin1",creadoPor:"cont1",  creadoEn:"2026-03-15" },
];

const SEED_POLIZAS = [
  { id:"p1", clienteId:"c1", numero:"ING-001", tipo:"Ingresos", fecha:"2026-05-31", descripcion:"CFDIs emitidos Mayo 2026",    monto:125400,  uuid:"3D7A-F291-...", estado:"Enviada",      creadoPor:"aux1", revisadoPor:"cont1", autorizadoPor:"admin1" },
  { id:"p2", clienteId:"c2", numero:"EGR-012", tipo:"Egresos",  fecha:"2026-05-28", descripcion:"Compras mayo – proveedores",  monto:48900.5, uuid:"A1F2-8B3C-...", estado:"Por revisar",  creadoPor:"aux1", revisadoPor:null,    autorizadoPor:null    },
  { id:"p3", clienteId:"c1", numero:"DIA-003", tipo:"Diario",   fecha:"2026-05-15", descripcion:"Conciliación BANAMEX Mayo",   monto:0,       uuid:"",              estado:"Borrador",     creadoPor:"aux1", revisadoPor:null,    autorizadoPor:null    },
];

// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════
const today    = new Date().toISOString().split("T")[0];
const fmtDate  = d => { if (!d) return "—"; const [y,m,dd] = d.split("-"); return `${dd}/${m}/${y}`; };
const fmtMXN   = n => (n||0).toLocaleString("es-MX", { style:"currency", currency:"MXN" });
const daysLeft = d => d ? Math.ceil((new Date(d) - new Date(today)) / 86400000) : null;
const uid      = () => Math.random().toString(36).slice(2,9);
const userName = id => USERS_LIVE.find(u => u.id===id)?.name ?? "—";
const initials = name => name.trim().split(" ").slice(0,2).map(w=>w[0]?.toUpperCase()||"").join("") || "??";

// ═══════════════════════════════════════════════════════════════
// COMPONENTES BASE
// ═══════════════════════════════════════════════════════════════
const Avatar = ({ userId, size=28 }) => {
  const u = USERS_LIVE.find(x => x.id===userId);
  if (!u) return null;
  const rc = ROLE_COLORS[u.role] || ROLE_COLORS.Auxiliar;
  return (
    <span title={u.name} style={{
      width:size, height:size, borderRadius:"50%", background:rc.bg, color:rc.text,
      fontSize:size*0.38, fontWeight:800, display:"inline-flex", alignItems:"center",
      justifyContent:"center", border:`1.5px solid ${rc.text}22`, flexShrink:0
    }}>{u.avatar}</span>
  );
};

const Badge = ({ label, bg, text }) => (
  <span style={{ background:bg, color:text, padding:"2px 9px", borderRadius:99, fontSize:11, fontWeight:700, whiteSpace:"nowrap" }}>{label}</span>
);
const RoleBadge = ({ role }) => <Badge label={role} {...(ROLE_COLORS[role]||ROLE_COLORS.Auxiliar)} />;

const Card = ({ children, style }) => (
  <div style={{ background:C.surface, borderRadius:12, border:`1px solid ${C.border}`, padding:"18px 22px", ...style }}>{children}</div>
);

const Btn = ({ children, onClick, variant="primary", small, disabled }) => {
  const map = {
    primary:{ bg:C.navy,       fg:"#fff" },
    amber:  { bg:C.amber,      fg:"#fff" },
    success:{ bg:C.success,    fg:"#fff" },
    ghost:  { bg:"transparent",fg:C.slate, border:`1px solid ${C.border}` },
    danger: { bg:C.dangerBg,   fg:C.danger },
    purple: { bg:C.purpleBg,   fg:C.purple },
  };
  const s = map[variant]||map.primary;
  return (
    <button onClick={disabled?undefined:onClick} style={{
      background:disabled?C.border:s.bg, color:disabled?C.slateLight:s.fg,
      border:s.border||"none", borderRadius:7, cursor:disabled?"not-allowed":"pointer",
      padding:small?"5px 11px":"8px 16px", fontSize:small?12:13, fontWeight:700,
      display:"inline-flex", alignItems:"center", gap:5, opacity:disabled?.6:1
    }}>{children}</button>
  );
};

const Input = ({ label, value, onChange, type="text", placeholder, required }) => (
  <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
    {label && <label style={{ fontSize:12, fontWeight:700, color:C.slate, textTransform:"uppercase", letterSpacing:".4px" }}>{label}{required&&<span style={{color:C.danger}}> *</span>}</label>}
    <input type={type} value={value} onChange={onChange} placeholder={placeholder} style={{
      border:`1px solid ${C.border}`, borderRadius:7, padding:"8px 11px", fontSize:13, color:C.navy, background:C.bg, outline:"none"
    }} />
  </div>
);

const Sel = ({ label, value, onChange, options, required }) => (
  <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
    {label && <label style={{ fontSize:12, fontWeight:700, color:C.slate, textTransform:"uppercase", letterSpacing:".4px" }}>{label}{required&&<span style={{color:C.danger}}> *</span>}</label>}
    <select value={value} onChange={onChange} style={{
      border:`1px solid ${C.border}`, borderRadius:7, padding:"8px 11px", fontSize:13, color:C.navy, background:C.bg
    }}>
      {options.map(o => typeof o==="string" ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>
);

const Modal = ({ title, onClose, children, wide }) => (
  <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.5)", zIndex:200,
    display:"flex", alignItems:"center", justifyContent:"center", padding:16 }}>
    <div style={{ background:C.surface, borderRadius:16, width:"100%", maxWidth:wide?680:520,
      padding:28, maxHeight:"92vh", overflowY:"auto" }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
        <h2 style={{ margin:0, fontSize:18, color:C.navy, fontWeight:800 }}>{title}</h2>
        <button onClick={onClose} style={{ background:"none", border:"none", fontSize:22, cursor:"pointer", color:C.slateLight }}>×</button>
      </div>
      {children}
    </div>
  </div>
);

const Toast = ({ msg, type, onDone }) => {
  useEffect(() => { const t = setTimeout(onDone, 2800); return ()=>clearTimeout(t); }, []);
  const colors = { ok:[C.successBg,C.success], err:[C.dangerBg,C.danger], info:[C.infoBg,C.info] };
  const [bg,fg] = colors[type]||colors.info;
  return (
    <div style={{ position:"fixed", bottom:24, right:24, background:bg, color:fg,
      border:`1.5px solid ${fg}33`, borderRadius:10, padding:"11px 20px",
      fontWeight:700, fontSize:13, zIndex:999, boxShadow:"0 4px 18px rgba(0,0,0,.12)" }}>
      {msg}
    </div>
  );
};

// Indicador de sincronización en vivo
const LiveDot = () => (
  <span style={{ display:"inline-flex", alignItems:"center", gap:5, fontSize:11, color:C.success }}>
    <span style={{ width:7, height:7, borderRadius:"50%", background:C.success,
      animation:"pulse 1.5s infinite", display:"inline-block" }} />
    En vivo
    <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }`}</style>
  </span>
);

const FlowChip = ({ label, userId, color }) => (
  <div style={{ display:"flex", alignItems:"center", gap:4 }}>
    <span style={{ fontSize:11, color:C.slateLight }}>{label}:</span>
    {userId
      ? <><Avatar userId={userId} size={18}/><span style={{ fontSize:11, fontWeight:700, color }}>{userName(userId)}</span></>
      : <span style={{ fontSize:11, color:C.slateLight }}>Pendiente</span>}
  </div>
);

// ═══════════════════════════════════════════════════════════════
// PANTALLA DE LOGIN
// ═══════════════════════════════════════════════════════════════
function LoginScreen({ onLogin, users, onSaveUser, onDelUser }) {
  const [selected, setSelected] = useState(null);
  const [modalAdd, setModalAdd] = useState(false);
  const [delMode,  setDelMode]  = useState(false);
  const [form, setForm] = useState({ name:"", role:"Contador" });

  const saveUser = () => {
    if (!form.name.trim()) return;
    onSaveUser({ id:"u"+Date.now(), name:form.name.trim(), role:form.role, avatar:initials(form.name) });
    setForm({ name:"", role:"Contador" });
    setModalAdd(false);
  };

  return (
    <div style={{ minHeight:"100vh", background:C.bg, display:"flex", alignItems:"center", justifyContent:"center", padding:24 }}>
      <div style={{ maxWidth:680, width:"100%" }}>
        <div style={{ textAlign:"center", marginBottom:28 }}>
          <div style={{ fontSize:38, fontWeight:900, color:C.navy, letterSpacing:"-1.5px" }}>
            <span style={{ color:C.amberLight }}>▪</span> GUTMORDESK
          </div>
          <p style={{ color:C.slateLight, fontSize:14, marginTop:6 }}>Sistema de control para despacho contable</p>
          <div style={{ marginTop:8 }}><LiveDot /></div>
        </div>

        {["Admin","Contador","Auxiliar"].map(role => (
          <div key={role} style={{ marginBottom:18 }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8 }}>
              <RoleBadge role={role} />
              <span style={{ fontSize:12, color:C.slateLight, fontWeight:600 }}>
                {role==="Admin"?"· Acceso total · Autoriza":role==="Contador"?"· Crea, edita, revisa":"· Captura y consulta"}
              </span>
            </div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
              {users.filter(u=>u.role===role).map(u => (
                <button key={u.id} onClick={() => setSelected(u.id)} style={{
                  background:selected===u.id?C.navy:C.surface,
                  color:selected===u.id?"#fff":C.navy,
                  border:`2px solid ${selected===u.id?C.navy:C.border}`,
                  borderRadius:10, padding:"7px 14px", cursor:"pointer", fontWeight:700,
                  fontSize:13, display:"flex", alignItems:"center", gap:7
                }}>
                  <span style={{ width:27, height:27, borderRadius:"50%",
                    background:selected===u.id?"rgba(255,255,255,.2)":ROLE_COLORS[role].bg,
                    color:selected===u.id?"#fff":ROLE_COLORS[role].text,
                    fontSize:10, fontWeight:800, display:"inline-flex", alignItems:"center", justifyContent:"center" }}>
                    {u.avatar}
                  </span>
                  {u.name}
                  {delMode && !USERS_BASE.find(b=>b.id===u.id) && (
                    <span onClick={e=>{e.stopPropagation();onDelUser(u.id);if(selected===u.id)setSelected(null);}}
                      style={{ marginLeft:2, background:C.danger, color:"#fff", borderRadius:"50%",
                        width:16, height:16, fontSize:10, fontWeight:900, display:"inline-flex",
                        alignItems:"center", justifyContent:"center" }}>×</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}

        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:24, flexWrap:"wrap", gap:10 }}>
          <div style={{ display:"flex", gap:8 }}>
            <Btn variant="amber" onClick={()=>setModalAdd(true)}>+ Agregar usuario</Btn>
            <Btn variant="ghost" onClick={()=>setDelMode(d=>!d)}>{delMode?"✓ Listo":"✎ Gestionar"}</Btn>
          </div>
          <Btn onClick={()=>selected&&onLogin(selected)} disabled={!selected}>Entrar al sistema →</Btn>
        </div>
        {delMode && <p style={{ fontSize:11, color:C.slateLight, marginTop:8 }}>* Solo se eliminan usuarios agregados manualmente.</p>}
      </div>

      {modalAdd && (
        <Modal title="Agregar usuario" onClose={()=>setModalAdd(false)}>
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            <Input label="Nombre completo" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="Ej. María González" required />
            <Sel label="Rol" value={form.role} onChange={e=>setForm(f=>({...f,role:e.target.value}))} options={["Admin","Contador","Auxiliar"]} />
            <div style={{ background:C.bg, borderRadius:8, padding:"10px 14px", fontSize:12, color:C.slateLight }}>
              <strong>Admin:</strong> Acceso total, autoriza &nbsp;·&nbsp; <strong>Contador:</strong> Crea, edita, revisa &nbsp;·&nbsp; <strong>Auxiliar:</strong> Solo captura
            </div>
            <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
              <Btn variant="ghost" onClick={()=>setModalAdd(false)}>Cancelar</Btn>
              <Btn variant="amber" onClick={saveUser}>Agregar</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// CLIENTES
// ═══════════════════════════════════════════════════════════════
function ClientesModule({ clientes, tareas, polizas, user, perms, onSave, onDelete, toast }) {
  const [search, setSearch] = useState("");
  const [modal, setModal]   = useState(false);
  const [form, setForm]     = useState({ nombre:"", rfc:"", regimen:"General de Ley", contacto:"", tel:"", email:"", estado:"Activo" });

  const filtered = clientes.filter(c =>
    c.nombre.toLowerCase().includes(search.toLowerCase()) ||
    c.rfc.toLowerCase().includes(search.toLowerCase())
  );

  const save = async () => {
    if (!form.nombre || !form.rfc) return;
    await onSave("clientes", { ...form, id:uid(), creadoPor:user.id });
    toast("Cliente registrado","ok");
    setModal(false);
  };

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16, flexWrap:"wrap", gap:10 }}>
        <div>
          <h2 style={{ margin:0, fontSize:21, color:C.navy, fontWeight:800 }}>Clientes</h2>
          <p style={{ margin:0, color:C.slateLight, fontSize:13 }}>{clientes.length} registrados · <LiveDot /></p>
        </div>
        {perms.canCreate && <Btn onClick={()=>{setForm({nombre:"",rfc:"",regimen:"General de Ley",contacto:"",tel:"",email:"",estado:"Activo"});setModal(true);}}>+ Nuevo cliente</Btn>}
      </div>

      <input placeholder="Buscar por nombre o RFC…" value={search} onChange={e=>setSearch(e.target.value)}
        style={{ width:"100%", border:`1px solid ${C.border}`, borderRadius:8, padding:"9px 13px", fontSize:13, marginBottom:14, background:C.bg, boxSizing:"border-box" }} />

      <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
        {filtered.map(c => {
          const tc = tareas.filter(t=>t.clienteId===c.id).length;
          const pc = polizas.filter(p=>p.clienteId===c.id).length;
          return (
            <Card key={c.id} style={{ borderLeft:`4px solid ${C.navy}` }}>
              <div style={{ display:"flex", justifyContent:"space-between", flexWrap:"wrap", gap:8 }}>
                <div>
                  <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
                    <span style={{ fontWeight:800, color:C.navy, fontSize:15 }}>{c.nombre}</span>
                    <Badge label={c.estado} bg={c.estado==="Activo"?C.successBg:C.border} text={c.estado==="Activo"?C.success:C.slateLight} />
                  </div>
                  <div style={{ color:C.slateLight, fontSize:12, marginTop:4 }}>RFC: <strong>{c.rfc}</strong> · {c.regimen} · {c.contacto}</div>
                  <div style={{ color:C.slateLight, fontSize:11, marginTop:2 }}>{c.email} · {c.tel}</div>
                  <div style={{ marginTop:6, display:"flex", alignItems:"center", gap:5 }}>
                    <span style={{ fontSize:11, color:C.slateLight }}>Registrado por:</span>
                    <Avatar userId={c.creadoPor} size={18}/><span style={{ fontSize:11, color:C.slateLight }}>{userName(c.creadoPor)}</span>
                  </div>
                </div>
                <div style={{ display:"flex", gap:6, alignItems:"flex-start", flexWrap:"wrap" }}>
                  <Badge label={`${tc} tarea${tc!==1?"s":""}`} bg={C.infoBg} text={C.info} />
                  <Badge label={`${pc} póliza${pc!==1?"s":""}`} bg={C.purpleBg} text={C.purple} />
                  {perms.canDelete && <Btn variant="danger" small onClick={()=>onDelete("clientes",c.id).then(()=>toast("Eliminado","info"))}>✕</Btn>}
                </div>
              </div>
            </Card>
          );
        })}
        {filtered.length===0 && <p style={{ textAlign:"center", color:C.slateLight, padding:32 }}>Sin resultados.</p>}
      </div>

      {modal && (
        <Modal title="Nuevo Cliente" onClose={()=>setModal(false)}>
          <div style={{ display:"flex", flexDirection:"column", gap:13 }}>
            <Input label="Razón social / Nombre" value={form.nombre} onChange={e=>setForm(f=>({...f,nombre:e.target.value}))} required />
            <Input label="RFC" value={form.rfc} onChange={e=>setForm(f=>({...f,rfc:e.target.value.toUpperCase()}))} placeholder="XAXX010101000" required />
            <Sel label="Régimen fiscal" value={form.regimen} onChange={e=>setForm(f=>({...f,regimen:e.target.value}))}
              options={["General de Ley","Personas Morales","RIF","Actividad Empresarial","Sueldos y Salarios","Arrendamiento","Sin obligaciones fiscales"]} />
            <Input label="Contacto" value={form.contacto} onChange={e=>setForm(f=>({...f,contacto:e.target.value}))} />
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
              <Input label="Teléfono" value={form.tel} onChange={e=>setForm(f=>({...f,tel:e.target.value}))} />
              <Input label="Email" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} type="email" />
            </div>
            <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
              <Btn variant="ghost" onClick={()=>setModal(false)}>Cancelar</Btn>
              <Btn onClick={save}>Guardar cliente</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TAREAS
// ═══════════════════════════════════════════════════════════════
const TAREA_S = {
  Pendiente:   { bg:C.warnBg,    text:C.warn,    dot:C.amberLight },
  "En proceso":{ bg:C.infoBg,    text:C.info,    dot:C.info },
  Urgente:     { bg:C.dangerBg,  text:C.danger,  dot:C.danger },
  Completado:  { bg:C.successBg, text:C.success, dot:C.success },
};

function TareasModule({ tareas, clientes, user, perms, onSave, onDelete, toast }) {
  const [filtro, setFiltro] = useState("Todas");
  const [modal, setModal]   = useState(false);
  const [detalle, setDetalle] = useState(null);
  const ef = { clienteId:"", titulo:"", tipo:"Declaración", vencimiento:"", estado:"Pendiente", notas:"", asignadoA:"" };
  const [form, setForm] = useState(ef);

  const filtered = tareas.filter(t =>
    filtro==="Todas" || t.estado===filtro ||
    (filtro==="Mis tareas" && (t.asignadoA===user.id||t.creadoPor===user.id))
  );
  const sorted = [...filtered].sort((a,b)=>({Urgente:0,Pendiente:1,"En proceso":2,Completado:3}[a.estado]??9)-({Urgente:0,Pendiente:1,"En proceso":2,Completado:3}[b.estado]??9));
  const counts = {
    Todas: tareas.length,
    "Mis tareas": tareas.filter(t=>t.asignadoA===user.id||t.creadoPor===user.id).length,
    Urgente: tareas.filter(t=>t.estado==="Urgente").length,
    Pendiente: tareas.filter(t=>t.estado==="Pendiente").length,
    "En proceso": tareas.filter(t=>t.estado==="En proceso").length,
    Completado: tareas.filter(t=>t.estado==="Completado").length,
  };

  const save = async () => {
    if (!form.titulo||!form.clienteId) return;
    await onSave("tareas", { ...form, id:uid(), creadoPor:user.id, creadoEn:today, revisadoPor:null, autorizadoPor:null });
    toast("Tarea creada","ok"); setModal(false);
  };
  const update = async (id, patch) => { await onSave("tareas", { id, ...patch }); };
  const tareaDetalle = detalle ? tareas.find(t=>t.id===detalle.id) : null;

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14, flexWrap:"wrap", gap:10 }}>
        <div>
          <h2 style={{ margin:0, fontSize:21, color:C.navy, fontWeight:800 }}>Tareas y Vencimientos</h2>
          <p style={{ margin:0, color:C.slateLight, fontSize:13 }}>Flujo: Captura → Revisión → Autorización · <LiveDot /></p>
        </div>
        {perms.canCreate && <Btn onClick={()=>{setForm(ef);setModal(true);}}>+ Nueva tarea</Btn>}
      </div>

      <div style={{ display:"flex", gap:6, marginBottom:16, flexWrap:"wrap" }}>
        {["Todas","Mis tareas","Urgente","Pendiente","En proceso","Completado"].map(s=>(
          <button key={s} onClick={()=>setFiltro(s)} style={{
            padding:"5px 13px", borderRadius:99, fontSize:12, fontWeight:700, cursor:"pointer",
            border:`1.5px solid ${filtro===s?C.navy:C.border}`,
            background:filtro===s?C.navy:C.surface, color:filtro===s?"#fff":C.slate
          }}>{s} <span style={{opacity:.65}}>({counts[s]??0})</span></button>
        ))}
      </div>

      <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
        {sorted.map(t => {
          const sc = TAREA_S[t.estado]||{bg:C.border,text:C.slate,dot:C.slateLight};
          const dl = daysLeft(t.vencimiento);
          const dlC = dl===null?C.slateLight:dl<0?C.danger:dl<=3?C.warn:C.success;
          const cliente = clientes.find(c=>c.id===t.clienteId);
          return (
            <Card key={t.id} style={{ borderLeft:`4px solid ${sc.dot}`, cursor:"pointer" }} onClick={()=>setDetalle(t)}>
              <div style={{ display:"flex", justifyContent:"space-between", flexWrap:"wrap", gap:8 }}>
                <div style={{ flex:1, minWidth:200 }}>
                  <div style={{ display:"flex", gap:7, alignItems:"center", flexWrap:"wrap" }}>
                    <span style={{ fontWeight:800, color:C.navy, fontSize:14 }}>{t.titulo}</span>
                    <Badge label={t.estado} bg={sc.bg} text={sc.text} />
                    <Badge label={t.tipo} bg={C.bg} text={C.slate} />
                  </div>
                  <div style={{ color:C.slateLight, fontSize:12, marginTop:4 }}>{cliente?.nombre??"—"}</div>
                  <div style={{ display:"flex", gap:14, marginTop:7, flexWrap:"wrap" }}>
                    <div style={{ display:"flex", alignItems:"center", gap:4 }}>
                      <span style={{ fontSize:11, color:C.slateLight }}>Asignado:</span>
                      {t.asignadoA?<><Avatar userId={t.asignadoA} size={18}/><span style={{fontSize:11}}>{userName(t.asignadoA)}</span></>:<span style={{fontSize:11,color:C.slateLight}}>—</span>}
                    </div>
                    <FlowChip label="Revisado"   userId={t.revisadoPor}    color={C.info}    />
                    <FlowChip label="Autorizado" userId={t.autorizadoPor}  color={C.success} />
                  </div>
                </div>
                <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:5, flexShrink:0 }}>
                  <span style={{ fontSize:13, fontWeight:800, color:dlC }}>
                    {dl===null?"—":dl<0?`Vencida ${Math.abs(dl)}d`:dl===0?"Hoy":`${dl}d`}
                  </span>
                  <span style={{ fontSize:11, color:C.slateLight }}>{fmtDate(t.vencimiento)}</span>
                  <div style={{ display:"flex", gap:5, marginTop:4 }} onClick={e=>e.stopPropagation()}>
                    {perms.canEdit && (
                      <select value={t.estado} onChange={e=>update(t.id,{estado:e.target.value}).then(()=>toast(`Estado → ${e.target.value}`,"info"))}
                        style={{ fontSize:11, border:`1px solid ${C.border}`, borderRadius:6, padding:"3px 6px", background:C.bg, cursor:"pointer" }}>
                        {["Pendiente","En proceso","Urgente","Completado"].map(s=><option key={s}>{s}</option>)}
                      </select>
                    )}
                    {perms.canDelete && <Btn variant="danger" small onClick={()=>onDelete("tareas",t.id).then(()=>toast("Tarea eliminada","info"))}>✕</Btn>}
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
        {sorted.length===0 && <p style={{ textAlign:"center", color:C.slateLight, padding:32 }}>Sin tareas en esta vista.</p>}
      </div>

      {modal && (
        <Modal title="Nueva Tarea" onClose={()=>setModal(false)}>
          <div style={{ display:"flex", flexDirection:"column", gap:13 }}>
            <Sel label="Cliente" value={form.clienteId} onChange={e=>setForm(f=>({...f,clienteId:e.target.value}))} required
              options={[{value:"",label:"-- Seleccionar --"},...clientes.map(c=>({value:c.id,label:c.nombre}))]} />
            <Input label="Título" value={form.titulo} onChange={e=>setForm(f=>({...f,titulo:e.target.value}))} required />
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
              <Sel label="Tipo" value={form.tipo} onChange={e=>setForm(f=>({...f,tipo:e.target.value}))}
                options={["Declaración","Pólizas","Conciliación","CFDI","Nómina","Reportes","Otro"]} />
              <Input label="Vencimiento" value={form.vencimiento} onChange={e=>setForm(f=>({...f,vencimiento:e.target.value}))} type="date" />
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
              <Sel label="Estado" value={form.estado} onChange={e=>setForm(f=>({...f,estado:e.target.value}))} options={["Pendiente","En proceso","Urgente"]} />
              <Sel label="Asignar a" value={form.asignadoA} onChange={e=>setForm(f=>({...f,asignadoA:e.target.value}))}
                options={[{value:"",label:"Sin asignar"},...USERS_LIVE.map(u=>({value:u.id,label:`${u.name} (${u.role})`}))]} />
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
              <label style={{ fontSize:12, fontWeight:700, color:C.slate, textTransform:"uppercase" }}>Notas</label>
              <textarea value={form.notas} onChange={e=>setForm(f=>({...f,notas:e.target.value}))} rows={3}
                style={{ border:`1px solid ${C.border}`, borderRadius:7, padding:"8px 11px", fontSize:13, resize:"vertical", background:C.bg }} />
            </div>
            <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
              <Btn variant="ghost" onClick={()=>setModal(false)}>Cancelar</Btn>
              <Btn onClick={save}>Guardar tarea</Btn>
            </div>
          </div>
        </Modal>
      )}

      {tareaDetalle && (
        <Modal title="Detalle de Tarea" onClose={()=>setDetalle(null)} wide>
          <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
            <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
              <span style={{ fontWeight:800, fontSize:16, color:C.navy }}>{tareaDetalle.titulo}</span>
              <Badge label={tareaDetalle.estado} {...(TAREA_S[tareaDetalle.estado]||{})} />
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, fontSize:13 }}>
              <div><span style={{color:C.slateLight}}>Cliente:</span> <strong>{clientes.find(c=>c.id===tareaDetalle.clienteId)?.nombre??"—"}</strong></div>
              <div><span style={{color:C.slateLight}}>Tipo:</span> <strong>{tareaDetalle.tipo}</strong></div>
              <div><span style={{color:C.slateLight}}>Vencimiento:</span> <strong>{fmtDate(tareaDetalle.vencimiento)}</strong></div>
              <div><span style={{color:C.slateLight}}>Creado:</span> <strong>{fmtDate(tareaDetalle.creadoEn)}</strong></div>
            </div>
            {tareaDetalle.notas && <div style={{ background:C.bg, borderRadius:8, padding:"10px 14px", fontSize:13, color:C.slate }}>{tareaDetalle.notas}</div>}
            {/* Flujo visual */}
            <div style={{ background:C.bg, borderRadius:10, padding:"14px 18px" }}>
              <div style={{ fontWeight:800, fontSize:13, color:C.navy, marginBottom:12 }}>Flujo de trabajo</div>
              <div style={{ display:"flex", gap:6, alignItems:"center", flexWrap:"wrap" }}>
                {[
                  { label:"Creó",        userId:tareaDetalle.creadoPor,    done:true },
                  { label:"Responsable", userId:tareaDetalle.asignadoA,    done:!!tareaDetalle.asignadoA, icon:"?" },
                  { label:"Revisó",      userId:tareaDetalle.revisadoPor,  done:!!tareaDetalle.revisadoPor, icon:"✓" },
                  { label:"Autorizó",    userId:tareaDetalle.autorizadoPor,done:!!tareaDetalle.autorizadoPor, icon:"★" },
                ].map((s,i,arr) => (
                  <div key={s.label} style={{ display:"flex", alignItems:"center", gap:6 }}>
                    <div style={{ textAlign:"center" }}>
                      {s.done && s.userId
                        ? <Avatar userId={s.userId} size={34}/>
                        : <div style={{ width:34,height:34,borderRadius:"50%",border:`2px dashed ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,color:C.slateLight }}>{s.icon}</div>}
                      <div style={{ fontSize:10, color:C.slateLight, marginTop:2 }}>{s.label}</div>
                      <div style={{ fontSize:11, fontWeight:700, color:s.done&&s.userId?C.navy:C.slateLight }}>
                        {s.done&&s.userId?userName(s.userId):"Pendiente"}
                      </div>
                    </div>
                    {i<arr.length-1 && <div style={{ color:C.border, fontSize:20 }}>→</div>}
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display:"flex", gap:10, justifyContent:"flex-end", flexWrap:"wrap" }}>
              {perms.canReview && !tareaDetalle.revisadoPor && (
                <Btn variant="purple" onClick={()=>update(tareaDetalle.id,{revisadoPor:user.id}).then(()=>toast("Revisado ✓","ok"))}>✓ Marcar revisado</Btn>
              )}
              {perms.canAuthorize && tareaDetalle.revisadoPor && !tareaDetalle.autorizadoPor && (
                <Btn variant="success" onClick={()=>update(tareaDetalle.id,{autorizadoPor:user.id,estado:"Completado"}).then(()=>{toast("Autorizado ✓","ok");setDetalle(null);})}>★ Autorizar</Btn>
              )}
              <Btn variant="ghost" onClick={()=>setDetalle(null)}>Cerrar</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// PÓLIZAS
// ═══════════════════════════════════════════════════════════════
const POLIZA_S = {
  Borrador:     { bg:"#F0F4FF", text:"#3B4A8C" },
  "Por revisar":{ bg:C.warnBg,  text:C.warn    },
  Enviada:      { bg:C.successBg,text:C.success },
  Rechazada:    { bg:C.dangerBg, text:C.danger  },
};

function PolizasModule({ polizas, clientes, user, perms, onSave, onDelete, toast }) {
  const [search, setSearch]   = useState("");
  const [filtroTipo, setFT]   = useState("Todos");
  const [modal, setModal]     = useState(false);
  const [detalle, setDetalle] = useState(null);
  const ef = { clienteId:"", numero:"", tipo:"Ingresos", fecha:today, descripcion:"", monto:"", uuid:"", estado:"Borrador" };
  const [form, setForm] = useState(ef);

  const clienteNombre = id => clientes.find(c=>c.id===id)?.nombre??"—";
  const totales = useMemo(()=>({
    ingreso: polizas.filter(p=>p.tipo==="Ingresos").reduce((s,p)=>s+p.monto,0),
    egreso:  polizas.filter(p=>p.tipo==="Egresos").reduce((s,p)=>s+p.monto,0),
  }),[polizas]);

  const filtered = polizas.filter(p =>
    (filtroTipo==="Todos"||p.tipo===filtroTipo) &&
    (clienteNombre(p.clienteId).toLowerCase().includes(search.toLowerCase())||
     p.numero.toLowerCase().includes(search.toLowerCase())||
     p.descripcion.toLowerCase().includes(search.toLowerCase()))
  );

  const save = async () => {
    if (!form.numero||!form.clienteId) return;
    await onSave("polizas", { ...form, id:uid(), monto:parseFloat(form.monto)||0, creadoPor:user.id, revisadoPor:null, autorizadoPor:null });
    toast("Póliza registrada","ok"); setModal(false);
  };

  const polizaDetalle = detalle ? polizas.find(p=>p.id===detalle.id) : null;

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14, flexWrap:"wrap", gap:10 }}>
        <div>
          <h2 style={{ margin:0, fontSize:21, color:C.navy, fontWeight:800 }}>Pólizas y CFDIs</h2>
          <p style={{ margin:0, color:C.slateLight, fontSize:13 }}>Borrador → Revisión → Autorización → Enviada · <LiveDot /></p>
        </div>
        {perms.canCreate && <Btn onClick={()=>{setForm(ef);setModal(true);}}>+ Nueva póliza</Btn>}
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))", gap:10, marginBottom:18 }}>
        {[
          { label:"Ingresos",      value:fmtMXN(totales.ingreso), color:C.success },
          { label:"Egresos",       value:fmtMXN(totales.egreso),  color:C.danger  },
          { label:"Por revisar",   value:polizas.filter(p=>p.estado==="Por revisar").length, color:C.warn },
          { label:"Por autorizar", value:polizas.filter(p=>p.revisadoPor&&!p.autorizadoPor).length, color:C.purple },
        ].map(k=>(
          <Card key={k.label} style={{ padding:"12px 16px", borderTop:`3px solid ${k.color}` }}>
            <div style={{ fontSize:11, color:C.slateLight }}>{k.label}</div>
            <div style={{ fontSize:20, fontWeight:900, color:k.color, marginTop:2 }}>{k.value}</div>
          </Card>
        ))}
      </div>

      <div style={{ display:"flex", gap:8, marginBottom:12, flexWrap:"wrap" }}>
        <input placeholder="Buscar…" value={search} onChange={e=>setSearch(e.target.value)}
          style={{ flex:1, minWidth:160, border:`1px solid ${C.border}`, borderRadius:7, padding:"7px 11px", fontSize:13, background:C.bg }} />
        {["Todos","Ingresos","Egresos","Diario"].map(t=>(
          <button key={t} onClick={()=>setFT(t)} style={{
            padding:"6px 13px", borderRadius:7, fontSize:12, fontWeight:700, cursor:"pointer",
            border:`1.5px solid ${filtroTipo===t?C.navy:C.border}`,
            background:filtroTipo===t?C.navy:C.surface, color:filtroTipo===t?"#fff":C.slate
          }}>{t}</button>
        ))}
      </div>

      <Card style={{ padding:0, overflow:"hidden" }}>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}>
            <thead>
              <tr style={{ background:C.navy, color:"#fff" }}>
                {["Número","Tipo","Fecha","Cliente","Descripción","Monto","Capturó","Revisó","Autorizó","Estado",""].map(h=>(
                  <th key={h} style={{ padding:"10px 13px", textAlign:"left", fontWeight:700, fontSize:11, whiteSpace:"nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((p,i)=>{
                const sc = POLIZA_S[p.estado]||{bg:C.border,text:C.slate};
                return (
                  <tr key={p.id} style={{ background:i%2===0?C.surface:C.bg, borderBottom:`1px solid ${C.border}`, cursor:"pointer" }}
                    onClick={()=>setDetalle(p)}>
                    <td style={{ padding:"9px 13px", fontWeight:800, color:C.navy }}>{p.numero}</td>
                    <td style={{ padding:"9px 13px" }}>
                      <Badge label={p.tipo} bg={p.tipo==="Ingresos"?C.successBg:p.tipo==="Egresos"?C.dangerBg:C.infoBg}
                        text={p.tipo==="Ingresos"?C.success:p.tipo==="Egresos"?C.danger:C.info} />
                    </td>
                    <td style={{ padding:"9px 13px", color:C.slateLight, whiteSpace:"nowrap" }}>{fmtDate(p.fecha)}</td>
                    <td style={{ padding:"9px 13px", maxWidth:140, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{clienteNombre(p.clienteId)}</td>
                    <td style={{ padding:"9px 13px", maxWidth:180, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", color:C.slate }}>{p.descripcion}</td>
                    <td style={{ padding:"9px 13px", fontWeight:800, color:C.navy, whiteSpace:"nowrap" }}>{p.monto>0?fmtMXN(p.monto):"—"}</td>
                    <td style={{ padding:"9px 13px" }}><Avatar userId={p.creadoPor} size={22}/></td>
                    <td style={{ padding:"9px 13px" }}>{p.revisadoPor?<Avatar userId={p.revisadoPor} size={22}/>:<span style={{color:C.slateLight}}>—</span>}</td>
                    <td style={{ padding:"9px 13px" }}>{p.autorizadoPor?<Avatar userId={p.autorizadoPor} size={22}/>:<span style={{color:C.slateLight}}>—</span>}</td>
                    <td style={{ padding:"9px 13px" }}><Badge label={p.estado} bg={sc.bg} text={sc.text}/></td>
                    <td style={{ padding:"9px 13px" }} onClick={e=>e.stopPropagation()}>
                      {perms.canDelete && <Btn variant="danger" small onClick={()=>onDelete("polizas",p.id).then(()=>toast("Póliza eliminada","info"))}>✕</Btn>}
                    </td>
                  </tr>
                );
              })}
              {filtered.length===0 && <tr><td colSpan={11} style={{ textAlign:"center", padding:32, color:C.slateLight }}>Sin pólizas.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      {modal && (
        <Modal title="Nueva Póliza" onClose={()=>setModal(false)}>
          <div style={{ display:"flex", flexDirection:"column", gap:13 }}>
            <Sel label="Cliente" value={form.clienteId} onChange={e=>setForm(f=>({...f,clienteId:e.target.value}))} required
              options={[{value:"",label:"-- Seleccionar --"},...clientes.map(c=>({value:c.id,label:c.nombre}))]} />
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
              <Input label="Número" value={form.numero} onChange={e=>setForm(f=>({...f,numero:e.target.value}))} placeholder="ING-001" required />
              <Sel label="Tipo" value={form.tipo} onChange={e=>setForm(f=>({...f,tipo:e.target.value}))} options={["Ingresos","Egresos","Diario"]} />
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
              <Input label="Fecha" value={form.fecha} onChange={e=>setForm(f=>({...f,fecha:e.target.value}))} type="date" />
              <Input label="Monto ($)" value={form.monto} onChange={e=>setForm(f=>({...f,monto:e.target.value}))} type="number" placeholder="0.00" />
            </div>
            <Input label="Descripción" value={form.descripcion} onChange={e=>setForm(f=>({...f,descripcion:e.target.value}))} />
            <Input label="UUID CFDI" value={form.uuid} onChange={e=>setForm(f=>({...f,uuid:e.target.value}))} placeholder="Opcional" />
            <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
              <Btn variant="ghost" onClick={()=>setModal(false)}>Cancelar</Btn>
              <Btn onClick={save}>Guardar póliza</Btn>
            </div>
          </div>
        </Modal>
      )}

      {polizaDetalle && (
        <Modal title="Detalle de Póliza" onClose={()=>setDetalle(null)} wide>
          <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
            <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
              <span style={{ fontWeight:900, fontSize:17, color:C.navy }}>{polizaDetalle.numero}</span>
              <Badge label={polizaDetalle.tipo}
                bg={polizaDetalle.tipo==="Ingresos"?C.successBg:polizaDetalle.tipo==="Egresos"?C.dangerBg:C.infoBg}
                text={polizaDetalle.tipo==="Ingresos"?C.success:polizaDetalle.tipo==="Egresos"?C.danger:C.info} />
              <Badge label={polizaDetalle.estado} {...(POLIZA_S[polizaDetalle.estado]||{})} />
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, fontSize:13 }}>
              <div><span style={{color:C.slateLight}}>Cliente:</span> <strong>{clienteNombre(polizaDetalle.clienteId)}</strong></div>
              <div><span style={{color:C.slateLight}}>Fecha:</span> <strong>{fmtDate(polizaDetalle.fecha)}</strong></div>
              <div><span style={{color:C.slateLight}}>Monto:</span> <strong>{fmtMXN(polizaDetalle.monto)}</strong></div>
              {polizaDetalle.uuid && <div><span style={{color:C.slateLight}}>UUID:</span> <strong style={{fontSize:11}}>{polizaDetalle.uuid}</strong></div>}
            </div>
            {polizaDetalle.descripcion && <div style={{ background:C.bg, borderRadius:8, padding:"10px 14px", fontSize:13, color:C.slate }}>{polizaDetalle.descripcion}</div>}
            <div style={{ background:C.bg, borderRadius:10, padding:"14px 18px" }}>
              <div style={{ fontWeight:800, fontSize:13, color:C.navy, marginBottom:12 }}>Flujo de autorización</div>
              <div style={{ display:"flex", gap:6, alignItems:"center", flexWrap:"wrap" }}>
                {[
                  { label:"Capturó",  userId:polizaDetalle.creadoPor,     done:true,                          icon:"?" },
                  { label:"Revisó",   userId:polizaDetalle.revisadoPor,   done:!!polizaDetalle.revisadoPor,   icon:"✓" },
                  { label:"Autorizó", userId:polizaDetalle.autorizadoPor, done:!!polizaDetalle.autorizadoPor, icon:"★" },
                ].map((s,i,arr)=>(
                  <div key={s.label} style={{ display:"flex", alignItems:"center", gap:6 }}>
                    <div style={{ textAlign:"center" }}>
                      {s.done&&s.userId?<Avatar userId={s.userId} size={34}/>
                        :<div style={{ width:34,height:34,borderRadius:"50%",border:`2px dashed ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,color:C.slateLight }}>{s.icon}</div>}
                      <div style={{ fontSize:10, color:C.slateLight, marginTop:2 }}>{s.label}</div>
                      <div style={{ fontSize:11, fontWeight:700, color:s.done&&s.userId?C.navy:C.slateLight }}>{s.done&&s.userId?userName(s.userId):"Pendiente"}</div>
                    </div>
                    {i<arr.length-1 && <div style={{ color:C.border, fontSize:20 }}>→</div>}
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display:"flex", gap:10, justifyContent:"flex-end", flexWrap:"wrap" }}>
              {perms.canReview && !polizaDetalle.revisadoPor && (
                <Btn variant="purple" onClick={()=>onSave("polizas",{id:polizaDetalle.id,revisadoPor:user.id,estado:"Por revisar"}).then(()=>toast("Revisada ✓","ok"))}>✓ Revisar póliza</Btn>
              )}
              {perms.canAuthorize && polizaDetalle.revisadoPor && !polizaDetalle.autorizadoPor && (
                <Btn variant="success" onClick={()=>onSave("polizas",{id:polizaDetalle.id,autorizadoPor:user.id,estado:"Enviada"}).then(()=>{toast("Autorizada ✓","ok");setDetalle(null);})}>★ Autorizar y enviar</Btn>
              )}
              <Btn variant="ghost" onClick={()=>setDetalle(null)}>Cerrar</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════════════════
function Dashboard({ clientes, tareas, polizas, user }) {
  const vencenHoy    = tareas.filter(t=>t.vencimiento===today&&t.estado!=="Completado");
  const urgentes     = tareas.filter(t=>t.estado==="Urgente");
  const porAutorizar = [...tareas.filter(t=>t.revisadoPor&&!t.autorizadoPor),...polizas.filter(p=>p.revisadoPor&&!p.autorizadoPor)];
  const proximas     = tareas.filter(t=>{const d=daysLeft(t.vencimiento);return d!==null&&d>0&&d<=7&&t.estado!=="Completado";})
                             .sort((a,b)=>daysLeft(a.vencimiento)-daysLeft(b.vencimiento));
  const cn = id => clientes.find(c=>c.id===id)?.nombre??"—";

  return (
    <div>
      <div style={{ marginBottom:20 }}>
        <h2 style={{ margin:0, fontSize:21, color:C.navy, fontWeight:800 }}>Panel General</h2>
        <p style={{ margin:0, color:C.slateLight, fontSize:13 }}>
          {new Date().toLocaleDateString("es-MX",{weekday:"long",year:"numeric",month:"long",day:"numeric"})} · <LiveDot />
        </p>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))", gap:10, marginBottom:22 }}>
        {[
          { label:"Clientes",       value:clientes.filter(c=>c.estado==="Activo").length, icon:"👤", color:C.navy    },
          { label:"Pendientes",     value:tareas.filter(t=>t.estado==="Pendiente"||t.estado==="En proceso").length, icon:"📋", color:C.warn },
          { label:"Urgentes",       value:urgentes.length, icon:"⚠️", color:C.danger  },
          { label:"Por revisar",    value:tareas.filter(t=>!t.revisadoPor&&t.estado!=="Completado").length + polizas.filter(p=>!p.revisadoPor&&p.estado!=="Enviada").length, icon:"🔍", color:C.info },
          { label:"Por autorizar",  value:porAutorizar.length, icon:"★", color:C.purple  },
          { label:"Completadas",    value:tareas.filter(t=>t.estado==="Completado").length, icon:"✅", color:C.success },
        ].map(k=>(
          <Card key={k.label} style={{ padding:"14px 16px", borderTop:`3px solid ${k.color}` }}>
            <div style={{ fontSize:20, marginBottom:2 }}>{k.icon}</div>
            <div style={{ fontSize:24, fontWeight:900, color:k.color }}>{k.value}</div>
            <div style={{ fontSize:11, color:C.slateLight, marginTop:2 }}>{k.label}</div>
          </Card>
        ))}
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))", gap:14 }}>
        <Card>
          <h3 style={{ margin:"0 0 10px", fontSize:14, color:C.navy, fontWeight:800 }}>🔔 Vence hoy</h3>
          {vencenHoy.length===0?<p style={{ color:C.slateLight, fontSize:13, margin:0 }}>Sin vencimientos hoy.</p>
            :vencenHoy.map(t=>(
              <div key={t.id} style={{ padding:"7px 0", borderBottom:`1px solid ${C.border}` }}>
                <div style={{ fontWeight:700, fontSize:13, color:C.navy }}>{t.titulo}</div>
                <div style={{ fontSize:11, color:C.slateLight }}>{cn(t.clienteId)}</div>
              </div>
            ))}
        </Card>
        <Card>
          <h3 style={{ margin:"0 0 10px", fontSize:14, color:C.navy, fontWeight:800 }}>📅 Próximos 7 días</h3>
          {proximas.length===0?<p style={{ color:C.slateLight, fontSize:13, margin:0 }}>Sin vencimientos próximos.</p>
            :proximas.map(t=>{const dl=daysLeft(t.vencimiento);return(
              <div key={t.id} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"6px 0", borderBottom:`1px solid ${C.border}` }}>
                <div>
                  <div style={{ fontWeight:700, fontSize:12, color:C.navy }}>{t.titulo}</div>
                  <div style={{ fontSize:11, color:C.slateLight }}>{cn(t.clienteId)}</div>
                </div>
                <span style={{ fontSize:12, fontWeight:800, color:dl<=2?C.danger:C.warn, whiteSpace:"nowrap" }}>{dl===1?"Mañana":`${dl}d`}</span>
              </div>
            );})}
        </Card>
        <Card style={{ borderTop:`3px solid ${C.purple}` }}>
          <h3 style={{ margin:"0 0 10px", fontSize:14, color:C.purple, fontWeight:800 }}>★ Por autorizar</h3>
          {porAutorizar.length===0?<p style={{ color:C.slateLight, fontSize:13, margin:0 }}>Todo al día.</p>
            :porAutorizar.slice(0,5).map((item,i)=>(
              <div key={i} style={{ padding:"6px 0", borderBottom:`1px solid ${C.border}` }}>
                <div style={{ fontWeight:700, fontSize:12, color:C.navy }}>{item.titulo??item.numero}</div>
                <div style={{ fontSize:11, color:C.slateLight }}>{cn(item.clienteId)} · Revisado por {userName(item.revisadoPor)}</div>
              </div>
            ))}
        </Card>
        {urgentes.length>0 && (
          <Card style={{ borderTop:`3px solid ${C.danger}` }}>
            <h3 style={{ margin:"0 0 10px", fontSize:14, color:C.danger, fontWeight:800 }}>⚠️ Urgentes</h3>
            {urgentes.map(t=>(
              <div key={t.id} style={{ padding:"6px 0", borderBottom:`1px solid ${C.border}` }}>
                <div style={{ fontWeight:800, fontSize:12, color:C.danger }}>{t.titulo}</div>
                <div style={{ fontSize:11, color:C.slateLight }}>{cn(t.clienteId)} · {fmtDate(t.vencimiento)}</div>
                <div style={{ display:"flex", alignItems:"center", gap:4, marginTop:2 }}>
                  <span style={{ fontSize:10, color:C.slateLight }}>Asignado:</span>
                  {t.asignadoA?<><Avatar userId={t.asignadoA} size={16}/><span style={{fontSize:10}}>{userName(t.asignadoA)}</span></>:<span style={{fontSize:10,color:C.slateLight}}>Sin asignar</span>}
                </div>
              </div>
            ))}
          </Card>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// APP PRINCIPAL
// ═══════════════════════════════════════════════════════════════
export default function App() {
  const [userId,  setUserId]  = useState(null);
  const [tab,     setTab]     = useState("dashboard");
  const [toast_,  setToast]   = useState(null);
  const [loaded,  setLoaded]  = useState(false);
  const [error,   setError]   = useState(false);

  const [users,    setUsers]    = useState([]);
  const [clientes, setClientes] = useState([]);
  const [tareas,   setTareas]   = useState([]);
  const [polizas,  setPolizas]  = useState([]);

  const seeded = useRef(false);

  // ── Escuchar Firestore en tiempo real ─────────────────────
  useEffect(() => {
    try {
      const u1 = listenCollection("usuarios",  docs => { USERS_LIVE = docs.length ? docs : [...USERS_BASE]; setUsers(USERS_LIVE); });
      const u2 = listenCollection("clientes",  docs => setClientes(docs));
      const u3 = listenCollection("tareas",    docs => setTareas(docs));
      const u4 = listenCollection("polizas",   docs => setPolizas(docs));
      setLoaded(true);
      return () => { u1(); u2(); u3(); u4(); };
    } catch (e) {
      console.error(e);
      setError(true);
      setLoaded(true);
    }
  }, []);

  // ── Sembrar datos ejemplo si colecciones vacías ───────────
  useEffect(() => {
    if (!loaded || seeded.current || error) return;
    if (clientes.length===0 && tareas.length===0) {
      seeded.current = true;
      SEED_CLIENTES.forEach(c => saveDoc("clientes", c));
      SEED_TAREAS.forEach(t => saveDoc("tareas", t));
      SEED_POLIZAS.forEach(p => saveDoc("polizas", p));
    }
    if (users.length===0) {
      USERS_BASE.forEach(u => saveDoc("usuarios", u));
    }
  }, [loaded, clientes.length, tareas.length, users.length, error]);

  // ── Helpers CRUD ──────────────────────────────────────────
  const onSave   = (col, obj) => saveDoc(col, obj);
  const onDelete = (col, id)  => deleteDocument(col, id);

  const onSaveUser = (u) => saveDoc("usuarios", u);
  const onDelUser  = (id) => deleteDocument("usuarios", id);

  const toast = (msg, type="info") => setToast({ msg, type });

  // ── Error de configuración Firebase ──────────────────────
  if (error) return (
    <div style={{ minHeight:"100vh", background:C.bg, display:"flex", alignItems:"center", justifyContent:"center", padding:24 }}>
      <Card style={{ maxWidth:500, textAlign:"center" }}>
        <div style={{ fontSize:32, marginBottom:12 }}>⚙️</div>
        <h2 style={{ color:C.navy, marginBottom:12 }}>Configurar Firebase</h2>
        <p style={{ color:C.slate, fontSize:14, lineHeight:1.6, marginBottom:16 }}>
          Abre el archivo <code style={{ background:C.bg, padding:"2px 6px", borderRadius:4 }}>src/firebase.js</code> y reemplaza los valores de <strong>firebaseConfig</strong> con los datos de tu proyecto en Firebase Console.
        </p>
        <div style={{ background:C.infoBg, borderRadius:8, padding:"12px 16px", fontSize:13, color:C.info, textAlign:"left" }}>
          <strong>Pasos:</strong><br/>
          1. firebase.google.com → Nuevo proyecto<br/>
          2. Agregar app Web → Copiar config<br/>
          3. Build → Firestore Database → Crear<br/>
          4. Pegar config en src/firebase.js<br/>
          5. <code>npm run build</code> y subir a Vercel
        </div>
      </Card>
    </div>
  );

  if (!loaded) return (
    <div style={{ minHeight:"100vh", background:C.bg, display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ textAlign:"center" }}>
        <div style={{ fontSize:36, fontWeight:900, color:C.navy, letterSpacing:"-1px", marginBottom:12 }}>
          <span style={{ color:C.amberLight }}>▪</span> GUTMORDESK
        </div>
        <div style={{ color:C.slateLight, fontSize:14 }}>Conectando con Firebase…</div>
      </div>
    </div>
  );

  const activeUsers = users.length ? users : USERS_BASE;
  if (!userId) return <LoginScreen onLogin={setUserId} users={activeUsers} onSaveUser={onSaveUser} onDelUser={onDelUser} />;

  const user  = activeUsers.find(u=>u.id===userId) || activeUsers[0];
  const perms = PERMS[user.role] || PERMS.Auxiliar;
  const urgentCount = tareas.filter(t=>t.estado==="Urgente").length;
  const authCount   = perms.canAuthorize ? [...tareas,...polizas].filter(x=>x.revisadoPor&&!x.autorizadoPor).length : 0;

  const TABS = [
    { id:"dashboard", label:"Panel"    },
    { id:"clientes",  label:"Clientes" },
    { id:"tareas",    label:"Tareas",   badge:urgentCount },
    { id:"polizas",   label:"Pólizas",  badge:authCount   },
  ];

  return (
    <div style={{ minHeight:"100vh", background:C.bg, fontFamily:"'Inter','Segoe UI',sans-serif" }}>
      <div style={{ background:C.navy, color:"#fff", padding:"0 20px", display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:8, minHeight:56 }}>
        <div style={{ display:"flex", alignItems:"center", gap:16 }}>
          <div style={{ fontWeight:900, fontSize:17, letterSpacing:"-0.5px" }}>
            <span style={{ color:C.amberLight }}>▪</span> GUTMORDESK
          </div>
          <nav style={{ display:"flex", gap:2 }}>
            {TABS.map(t=>(
              <button key={t.id} onClick={()=>setTab(t.id)} style={{
                background:tab===t.id?C.amberLight:"transparent",
                color:tab===t.id?C.navy:"rgba(255,255,255,.8)",
                border:"none", borderRadius:7, padding:"7px 13px", cursor:"pointer",
                fontWeight:700, fontSize:13, display:"flex", alignItems:"center", gap:5
              }}>
                {t.label}
                {t.badge>0 && <span style={{ background:C.danger, color:"#fff", borderRadius:99, fontSize:10, padding:"1px 5px", fontWeight:900 }}>{t.badge}</span>}
              </button>
            ))}
          </nav>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8, padding:"8px 0" }}>
          <Avatar userId={user.id} size={30}/>
          <div>
            <div style={{ fontSize:13, fontWeight:700 }}>{user.name}</div>
            <div style={{ fontSize:10, opacity:.7 }}><RoleBadge role={user.role}/></div>
          </div>
          <button onClick={()=>setUserId(null)} style={{ background:"rgba(255,255,255,.12)", border:"none", borderRadius:6, color:"rgba(255,255,255,.7)", cursor:"pointer", padding:"4px 10px", fontSize:11, marginLeft:6 }}>
            Cambiar
          </button>
        </div>
      </div>

      {user.role==="Auxiliar" && (
        <div style={{ background:C.warnBg, borderBottom:`1px solid ${C.amberLight}33`, padding:"6px 20px", fontSize:12, color:C.warn, fontWeight:600 }}>
          ⚠ Perfil Auxiliar: solo puedes capturar. Tus registros deben ser revisados por un Contador y autorizados por un Admin.
        </div>
      )}

      <div style={{ maxWidth:1140, margin:"0 auto", padding:"24px 18px" }}>
        {tab==="dashboard" && <Dashboard clientes={clientes} tareas={tareas} polizas={polizas} user={user}/>}
        {tab==="clientes"  && <ClientesModule clientes={clientes} tareas={tareas} polizas={polizas} user={user} perms={perms} onSave={onSave} onDelete={onDelete} toast={toast}/>}
        {tab==="tareas"    && <TareasModule   tareas={tareas} clientes={clientes} user={user} perms={perms} onSave={onSave} onDelete={onDelete} toast={toast}/>}
        {tab==="polizas"   && <PolizasModule  polizas={polizas} clientes={clientes} user={user} perms={perms} onSave={onSave} onDelete={onDelete} toast={toast}/>}
      </div>

      {toast_ && <Toast msg={toast_.msg} type={toast_.type} onDone={()=>setToast(null)}/>}
    </div>
  );
}
