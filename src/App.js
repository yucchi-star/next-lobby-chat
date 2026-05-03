import { useState, useEffect } from "react";
import { db, auth, provider } from "./firebase";
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy
} from "firebase/firestore";

import {
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "firebase/auth";

function App() {
  const [user, setUser] = useState(null);

  // 共通
  const [tab, setTab] = useState("chat");

  // チャット
  const [chatText, setChatText] = useState("");
  const [messages, setMessages] = useState([]);

  // 投稿
  const [postText, setPostText] = useState("");
  const [posts, setPosts] = useState([]);

  const displayName = user?.displayName;

  // ログイン
  const login = () => signInWithPopup(auth, provider);
  const logout = () => signOut(auth);

  // ユーザー状態
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  // チャット取得
  useEffect(() => {
    const q = query(collection(db, "messages"), orderBy("createdAt"));
    const unsub = onSnapshot(q, (snap) => {
      setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, []);

  // 投稿取得（インスタ）
  useEffect(() => {
    const q = query(collection(db, "posts"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      setPosts(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, []);

  // チャット送信
  const sendChat = async () => {
    if (!chatText.trim()) return;

    await addDoc(collection(db, "messages"), {
      user: displayName,
      text: chatText,
      createdAt: Date.now()
    });

    setChatText("");
  };

  // 投稿送信
  const sendPost = async () => {
    if (!postText.trim()) return;

    await addDoc(collection(db, "posts"), {
      user: displayName,
      text: postText,
      createdAt: Date.now(),
      likes: []
    });

    setPostText("");
  };

  if (!user) {
    return (
      <div style={{ padding: 20 }}>
        <h1>Next SNS</h1>
        <button onClick={login}>Googleログイン</button>
      </div>
    );
  }

  return (
    <div style={{ padding: 20 }}>

      {/* ヘッダー */}
      <h2>Next SNS</h2>
      <button onClick={logout}>ログアウト</button>

      {/* タブ */}
      <div style={{ marginTop: 10 }}>
        <button onClick={() => setTab("chat")}>チャット</button>
        <button onClick={() => setTab("post")}>投稿</button>
      </div>

      <hr />

      {/* チャット */}
      {tab === "chat" && (
        <div>
          <h3>チャット</h3>

          <div style={{ height: 200, overflow: "auto", border: "1px solid #ccc" }}>
            {messages.map(m => (
              <div key={m.id}>
                <b>{m.user}</b>: {m.text}
              </div>
            ))}
          </div>

          <input
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            placeholder="チャット"
          />
          <button onClick={sendChat}>送信</button>
        </div>
      )}

      {/* 投稿（インスタ風） */}
      {tab === "post" && (
        <div>
          <h3>投稿タイムライン</h3>

          <input
            value={postText}
            onChange={(e) => setPostText(e.target.value)}
            placeholder="投稿を書く"
          />
          <button onClick={sendPost}>投稿</button>

          <hr />

          {posts.map(p => (
            <div key={p.id} style={{ border: "1px solid #ddd", margin: 10, padding: 10 }}>
              <b>{p.user}</b>
              <p>{p.text}</p>
            </div>
          ))}
        </div>
      )}

    </div>
  );
}

export default App;