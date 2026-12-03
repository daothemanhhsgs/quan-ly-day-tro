import React, { createContext, useContext, useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient'; // Kiểm tra lại đúng đường dẫn tới axiosClient của bạn

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  // Tự động kiểm tra lại phiên đăng nhập khi người dùng F5
  useEffect(() => {
    const verifySession = async () => {
      const savedToken = localStorage.getItem('token');
      if (!savedToken) {
        setLoading(false);
        return;
      }
      try {
        // Vì axiosClient đã bóc sẵn response.data nên res = { success, message, data }
        const res = await axiosClient.get('/auth/me');
        setUser(res.data);
        setToken(savedToken);
        localStorage.setItem('user', JSON.stringify(res.data));
      } catch {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);
        setToken(null);
      } finally {
        setLoading(false);
      }
    };

    verifySession();
  }, []);

  // Giữ nguyên chữ ký cũ: login(userData, token) để tương thích 100% với khung starter
  const login = (userData, newToken) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(userData));
    setToken(newToken);
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, logout, isAuthenticated: !!user }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);