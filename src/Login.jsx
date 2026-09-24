import { useState } from "react";
import aviaMintLogo from './assets/aviamint-logo.png';
import { ENABLE_EMS } from './appConfig.js';
import './Login.css';


export default function Login({ onLogin }) {
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();

    const username = user.trim().toLowerCase();
    const password = pass.trim();

    if (username === "admin1" && password === "1234") {
      onLogin({ page: "main1", username: "admin1" });
    } else if ((username === "user" || username === "user1") && password === "1234") {
      onLogin({ page: "main2", username: username === "user1" ? "user1" : "user" });
    } else if (username === "admin2" && password === "1234") {
      onLogin({ page: "main3", username: "admin2" });
    } else if (ENABLE_EMS && username === "user3" && password === "1234") {
      onLogin({ page: "meds", username: "user3" });
    } else {
      alert("Credenciales inválidas");
    }
  };

  return (
    <div className="login-page">
      <header>
        <img className="gobierno-logo" src={aviaMintLogo} alt="AviaMint" />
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
