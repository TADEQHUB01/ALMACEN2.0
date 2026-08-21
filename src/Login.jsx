import { useState } from "react";
import gobiernoLogo from './assets/GOBIERNO.jpg';
import './Login.css';


export default function Login({ onLogin }) {
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();

    const username = user.trim().toLowerCase();
    const password = pass.trim();

    if (username === "admin1" && password === "1234") {
      onLogin("main1");
    } else if ((username === "user" || username === "user1") && password === "1234") {
      onLogin("main2");
    } else if (username === "admin2" && password === "1234") {
      onLogin("main3");
    } else {
      alert("Credenciales inválidas");
    }
  };

  return (
    <div className="login-page">
      <header>
        <img className="gobierno-logo" src={gobiernoLogo} alt="Gobierno" />
      </header>
      <div className="login-heading">
        <h1>Sistema de gestión de almacén</h1>
      </div>
      <form onSubmit={handleSubmit}>
        <input type="text" placeholder="Usuario" value={user} onChange={(e) => setUser(e.target.value)} />
        <input type="password" placeholder="Contraseña" value={pass} onChange={(e) => setPass(e.target.value)} />
        <button type="submit">Entrar</button>
      </form>
    </div>
  );
}
