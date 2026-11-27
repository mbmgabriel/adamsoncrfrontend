import React from 'react';
import Logo from '../assets/image/CRD_Logo.jpg';

export default function AuthLayout({ children }) {
  return (
    <main className="login_container">
      <div className="login_logo">
        <img src={Logo} alt="Adamson University Center for Research and Development" className="logo" />
        <h1 className="text-center login_title">Research Management Portal</h1>
      </div>
      <div className="login_form_container">{children}</div>
    </main>
  );
}
