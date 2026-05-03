import { useState, useEffect, useRef } from "react";
import { db, auth, provider } from "./firebase";
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  doc,
  setDoc,
  deleteDoc
} from "firebase/firestore";

import {
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "firebase/auth";

function App() {
  const [user, setUser] = useState(null);
  const [guestName, setGuestName] = useState(localStorage.getItem("guestName") || "");
  const [text, setText] = useState("");
  const [room, setRoom] = useState("ロビー");
  const [posts, setPosts] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [onlineVisible, setOnlineVisible] = useState(true);
  const [readVisible, setReadVisible] = useState(true);

  const lastSendTime = useRef(0);

  const displayName = user?.displayName || guestName;

  const rooms = ["ロビー", "ゲーム", "雑談", "相談", "勉強"];

  // ログイン
  const login = async () => {
    await signInWithPopup(auth, provider);
  };

  // ゲスト
  const enterGuest = () => {
    if (!guestName.trim()) return alert("名前を入力してください");
    if (guestName.length > 12) return alert("名前が長すぎます");

    localStorage.setItem("guestName", guestName);
    setUser({ uid: "guest_" + guestName, displayName: guestName });
  };

  // ログアウト
  const logout = async () => {
    if (user) {
      await deleteDoc(doc(db, "online", user.uid));
    }
    await signOut(auth);
  };

  // 投稿（荒らし対策込み）
  const sendPost = async () => {
    const now = Date.now();

    if (now - lastSendTime.current < 1500) {
      alert("少し待ってください");
      return;
    }

    if (!text.trim()) return;
    if (text.length > 200) return;

    lastSendTime.current = now;

    await addDoc(collection(db, "posts"), {
      user: displayName,
      uid: user.uid,
      room,
      content: text,
      createdAt: Date.now(),
      readBy: []
    });

    setText("");
  };

  // ユーザー管理 & オンライン登録
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u) {
        setUser(u);

        await setDoc(doc(db, "online", u.uid), {
          name: u.displayName,
          uid: u.uid,
          room,
          visible: true
        });
      }
    });

    return () => unsub();
  }, [room]);

  // 投稿取得
  useEffect(() => {
    const q = query(collection(db, "posts"), orderBy("createdAt", "asc"));

    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setPosts(data.filter((p) => p.room === room));
    });

    return () => unsub();
  }, [room]);

  // オンライン取得
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "online"), (snap) => {
      setOnlineUsers(
        snap.docs
          .map((d) => d.data())
          .filter((u) => u.room === room)
      );
    });

    return () => unsub();
  }, [room]);

  // 未ログイン
  if (!user) {
    return (
      <div style={{ padding: 20 }}>
        <h1>Next Lobby SNS</h1>

        <button onClick={login}>Googleログイン</button>

        <hr />

        <input
          placeholder="ゲスト名"
          value={guestName}
          onChange={(e) => setGuestName(e.target.value)}
        />

        <button onClick={enterGuest}>ゲスト参加</button>
      </div>
    );
  }

  return (
    <div style={{ padding: 20 }}>
      <h2>ロビー：{room}</h2>

      {/* 設定 */}
      <button onClick={() => setSettingsOpen(!settingsOpen)}>
        ⚙ 設定
      </button>

      {settingsOpen && (
        <div style={{ border: "1px solid #ccc", padding: 10 }}>
          <h4>プライバシー設定</h4>

          <label>
            <input
              type="checkbox"
              checked={onlineVisible}
              onChange={async (e) => {
                setOnlineVisible(e.target.checked);

                await setDoc(doc(db, "users", user.uid), {
                  onlineVisible: e.target.checked
                }, { merge: true });

                await setDoc(doc(db, "online", user.uid), {
                  name: displayName,
                  uid: user.uid,
                  room,
                  visible: e.target.checked
                });
              }}
            />
            オンライン表示
          </label>

          <br />

          <label>
            <input
              type="checkbox"
              checked={readVisible}
              onChange={async (e) => {
                setReadVisible(e.target.checked);

                await setDoc(doc(db, "users", user.uid), {
                  readVisible: e.target.checked
                }, { merge: true });
              }}
            />
            既読表示
          </label>
        </div>
      )}

      {/* 部屋 */}
      <select value={room} onChange={(e) => setRoom(e.target.value)}>
        {rooms.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>

      {/* オンライン */}
      <div>
        👥 この部屋：{onlineUsers.length}人
      </div>

      {onlineUsers.map((u, i) => (
        <div key={i}>🟢 {u.name}</div>
      ))}

      <hr />

      {/* チャット */}
      <div style={{ height: 300, overflow: "auto", border: "1px solid #ccc" }}>
        {posts.map((p) => (
          <div key={p.id} style={{ padding: 8 }}>
            <b>{p.user}</b>
            <div>{p.content}</div>

            {readVisible && (
              <small>👀 {p.readBy?.length || 0}人</small>
            )}
          </div>
        ))}
      </div>

      {/* 入力 */}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="発言"
      />

      <button onClick={sendPost}>送信</button>

      <hr />

      <button onClick={logout}>退出</button>
    </div>
  );
}

export default App;