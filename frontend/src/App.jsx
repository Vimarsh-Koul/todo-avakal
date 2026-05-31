import React, { useState, useEffect } from 'react';
import './App.css';

const FILTERS = ['all', 'active', 'completed'];

export default function App() {
  const [todos, setTodos] = useState([]);
  const [input, setInput] = useState('');
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch('/api/todos')
      .then(r => r.json())
      .then(data => setTodos(data))
      .catch(() => setError('Could not load todos.'))
      .finally(() => setLoading(false));
  }, []);

  async function addTodo(e) {
    e.preventDefault();
    if (!input.trim()) return;
    const res = await fetch('/api/todos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: input.trim() }),
    });
    if (res.ok) {
      setTodos([await res.json(), ...todos]);
      setInput('');
    }
  }

  async function toggle(id, completed) {
    const res = await fetch(`/api/todos/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: !completed }),
    });
    if (res.ok) {
      const updated = await res.json();
      setTodos(todos.map(t => (t.id === id ? updated : t)));
    }
  }

  async function remove(id) {
    const res = await fetch(`/api/todos/${id}`, { method: 'DELETE' });
    if (res.ok) setTodos(todos.filter(t => t.id !== id));
  }

  async function clearCompleted() {
    const completed = todos.filter(t => t.completed);
    await Promise.all(completed.map(t => fetch(`/api/todos/${t.id}`, { method: 'DELETE' })));
    setTodos(todos.filter(t => !t.completed));
  }

  const visible = todos.filter(t => {
    if (filter === 'active') return !t.completed;
    if (filter === 'completed') return t.completed;
    return true;
  });

  const completedCount = todos.filter(t => t.completed).length;
  const activeCount = todos.filter(t => !t.completed).length;

  return (
    <div className="app">
      <header>
        <h1>todo<span>-avakal</span></h1>
        {todos.length > 0 && (
          <span className="stats">{completedCount} of {todos.length} done</span>
        )}
      </header>

      <form className="add-form" onSubmit={addTodo}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="What needs to be done?"
          autoFocus
        />
        <button type="submit">Add</button>
      </form>

      {todos.length > 0 && (
        <div className="filters">
          {FILTERS.map(f => (
            <button
              key={f}
              className={filter === f ? 'active' : ''}
              onClick={() => setFilter(f)}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      )}

      {loading && <p className="message">Loading…</p>}
      {error && <p className="message error">{error}</p>}
      {!loading && !error && todos.length === 0 && (
        <p className="message">No todos yet — add one above!</p>
      )}
      {!loading && !error && todos.length > 0 && visible.length === 0 && (
        <p className="message">Nothing here.</p>
      )}

      {visible.length > 0 && (
        <ul className="todo-list">
          {visible.map(todo => (
            <li key={todo.id} className={todo.completed ? 'completed' : ''}>
              <input
                type="checkbox"
                checked={todo.completed}
                onChange={() => toggle(todo.id, todo.completed)}
              />
              <span className="title">{todo.title}</span>
              <button className="delete" onClick={() => remove(todo.id)} title="Delete">✕</button>
            </li>
          ))}
        </ul>
      )}

      {todos.length > 0 && (
        <div className="footer">
          <span className="count">{activeCount} item{activeCount !== 1 ? 's' : ''} left</span>
          {completedCount > 0 && (
            <button className="clear-btn" onClick={clearCompleted}>
              Clear completed
            </button>
          )}
        </div>
      )}
    </div>
  );
}
