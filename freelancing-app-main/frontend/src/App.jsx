import { useEffect, useMemo, useState } from "react";

const API_BASE_URL = "http://localhost:3000";
const STORAGE_KEY = "freelancing_auth";

function decodeJwt(token) {
  try {
    const payloadPart = token.split(".")[1];
    const base64 = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const payload = atob(base64);
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

function getStoredAuth() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

function App() {
  const [mode, setMode] = useState("login");
  const [auth, setAuth] = useState(getStoredAuth());
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState("client");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [projects, setProjects] = useState([]);
  const [proposalByProject, setProposalByProject] = useState({});
  const [applicationsByProject, setApplicationsByProject] = useState({});
  const [projectForm, setProjectForm] = useState({
    title: "",
    description: "",
    budget: "",
  });

  const role = auth?.role ?? null;
  const token = auth?.token ?? null;
  const userId = auth?.userId ?? null;

  useEffect(() => {
    const stored = getStoredAuth();
    if (!stored) return;
    if (stored.username) setUsername(stored.username);
    if (stored.password) setPassword(stored.password);
    if (stored.role) setSelectedRole(stored.role);
  }, []);

  const myProjects = useMemo(() => {
    if (!userId) return [];
    return projects.filter((project) => project.clientId === userId);
  }, [projects, userId]);

  useEffect(() => {
    if (!token) return;
    fetchProjects();
  }, [token]);

  async function request(path, options = {}) {
    const headers = {
      "Content-Type": "application/json",
      ...options.headers,
    };
    if (token) headers.authorization = `Bearer ${token}`;
    const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "Request failed");
    }
    return data;
  }

  async function onSignup(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const data = await request("/auth/signup", {
        method: "POST",
        body: JSON.stringify({
          username,
          password,
          role: selectedRole,
        }),
      });
      setMessage(data.message || "Signup successful. Please log in.");
      setMode("login");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function onLogin(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const data = await request("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      const payload = decodeJwt(data.token);
      if (!payload?.role || payload.role !== selectedRole) {
        throw new Error("Selected role does not match this account.");
      }
      const nextAuth = {
        username,
        password,
        token: data.token,
        role: payload.role,
        userId: payload.userId,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextAuth));
      setAuth(nextAuth);
      setMessage("Login successful");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  function onLogout() {
    localStorage.removeItem(STORAGE_KEY);
    setAuth(null);
    setProjects([]);
    setApplicationsByProject({});
    setMessage("Logged out");
  }

  async function fetchProjects() {
    try {
      const data = await request("/projects", { method: "GET" });
      setProjects(data.projects || []);
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function createProject(event) {
    event.preventDefault();
    setMessage("");
    try {
      const data = await request("/projects", {
        method: "POST",
        body: JSON.stringify({
          title: projectForm.title,
          description: projectForm.description,
          budget: Number(projectForm.budget),
        }),
      });
      setMessage(data.message || "Project created");
      setProjectForm({ title: "", description: "", budget: "" });
      fetchProjects();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function applyToProject(projectId) {
    const proposal = proposalByProject[projectId];
    if (!proposal) return;
    setMessage("");
    try {
      const data = await request(`/apply/${projectId}`, {
        method: "POST",
        body: JSON.stringify({ proposal }),
      });
      setMessage(data.message || "Applied successfully");
      setProposalByProject((current) => ({ ...current, [projectId]: "" }));
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function loadApplications(projectId) {
    setMessage("");
    try {
      const data = await request(`/applications/${projectId}`, { method: "GET" });
      setApplicationsByProject((current) => ({
        ...current,
        [projectId]: data.applications || [],
      }));
    } catch (error) {
      setMessage(error.message);
    }
  }

  if (!auth) {
    return (
      <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-8">
        <div className="mx-auto w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
          <h1 className="mb-1 text-2xl font-bold">Freelancing App</h1>
          <p className="mb-4 text-sm text-slate-600">Sign in as client or freelancer</p>

          <div className="mb-4 flex gap-2">
            <button
              className={`w-1/2 rounded-md px-3 py-2 text-sm font-medium ${mode === "login" ? "bg-blue-600 text-white" : "bg-slate-200"}`}
              onClick={() => setMode("login")}
              type="button"
            >
              Login
            </button>
            <button
              className={`w-1/2 rounded-md px-3 py-2 text-sm font-medium ${mode === "signup" ? "bg-blue-600 text-white" : "bg-slate-200"}`}
              onClick={() => setMode("signup")}
              type="button"
            >
              Signup
            </button>
          </div>

          <form className="space-y-3" onSubmit={mode === "login" ? onLogin : onSignup}>
            <input
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Username"
              required
            />
            <input
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Password"
              required
            />
            <select
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              value={selectedRole}
              onChange={(event) => setSelectedRole(event.target.value)}
            >
              <option value="client">Client</option>
              <option value="freelancer">Freelancer</option>
            </select>
            <button
              className="w-full rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-400"
              type="submit"
              disabled={loading}
            >
              {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          {message && <p className="mt-3 text-sm text-slate-700">{message}</p>}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-8">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-4 shadow">
          <div>
            <h2 className="text-xl font-bold capitalize">{role} Dashboard</h2>
            <p className="text-sm text-slate-600">Signed in as {auth.username}</p>
          </div>
          <button
            className="rounded-md bg-slate-800 px-3 py-2 text-sm font-semibold text-white"
            type="button"
            onClick={onLogout}
          >
            Logout
          </button>
        </header>

        {message && <p className="rounded-md bg-white p-3 text-sm shadow">{message}</p>}

        {role === "client" && (
          <>
            <section className="rounded-xl bg-white p-4 shadow">
              <h3 className="mb-3 text-lg font-semibold">Create Project</h3>
              <form className="grid gap-3 sm:grid-cols-2" onSubmit={createProject}>
                <input
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                  value={projectForm.title}
                  onChange={(event) =>
                    setProjectForm((current) => ({ ...current, title: event.target.value }))
                  }
                  placeholder="Project title"
                  required
                />
                <input
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                  value={projectForm.budget}
                  onChange={(event) =>
                    setProjectForm((current) => ({ ...current, budget: event.target.value }))
                  }
                  placeholder="Budget"
                  type="number"
                  min="1"
                  required
                />
                <textarea
                  className="sm:col-span-2 rounded-md border border-slate-300 px-3 py-2 text-sm"
                  value={projectForm.description}
                  onChange={(event) =>
                    setProjectForm((current) => ({ ...current, description: event.target.value }))
                  }
                  placeholder="Project description"
                  rows={3}
                  required
                />
                <button
                  className="sm:col-span-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white"
                  type="submit"
                >
                  Create Project
                </button>
              </form>
            </section>

            <section className="rounded-xl bg-white p-4 shadow">
              <h3 className="mb-3 text-lg font-semibold">My Open Projects</h3>
              <div className="space-y-3">
                {myProjects.length === 0 && (
                  <p className="text-sm text-slate-600">No projects yet.</p>
                )}
                {myProjects.map((project) => (
                  <article key={project._id} className="rounded-lg border border-slate-200 p-3">
                    <h4 className="font-semibold">{project.title}</h4>
                    <p className="text-sm text-slate-700">{project.description}</p>
                    <p className="mt-1 text-sm font-medium">Budget: {project.budget}</p>
                    <button
                      className="mt-2 rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
                      type="button"
                      onClick={() => loadApplications(project._id)}
                    >
                      View Applications
                    </button>

                    {(applicationsByProject[project._id] || []).length > 0 && (
                      <ul className="mt-3 space-y-2 rounded-md bg-slate-50 p-3">
                        {applicationsByProject[project._id].map((application) => (
                          <li key={application._id} className="text-sm">
                            <span className="font-semibold">{application.freelancerId?.username}:</span>{" "}
                            {application.proposal}
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            </section>
          </>
        )}

        {role === "freelancer" && (
          <section className="rounded-xl bg-white p-4 shadow">
            <h3 className="mb-3 text-lg font-semibold">Open Projects</h3>
            <div className="space-y-3">
              {projects.length === 0 && (
                <p className="text-sm text-slate-600">No open projects available.</p>
              )}
              {projects.map((project) => (
                <article key={project._id} className="rounded-lg border border-slate-200 p-3">
                  <h4 className="font-semibold">{project.title}</h4>
                  <p className="text-sm text-slate-700">{project.description}</p>
                  <p className="mt-1 text-sm font-medium">Budget: {project.budget}</p>
                  <textarea
                    className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    value={proposalByProject[project._id] || ""}
                    onChange={(event) =>
                      setProposalByProject((current) => ({
                        ...current,
                        [project._id]: event.target.value,
                      }))
                    }
                    placeholder="Write your proposal"
                    rows={3}
                  />
                  <button
                    className="mt-2 rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white"
                    type="button"
                    onClick={() => applyToProject(project._id)}
                  >
                    Apply
                  </button>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

export default App;
