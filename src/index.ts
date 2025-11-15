import express from "express";
import { dataGit, GitHubRepo } from "../common/interfaces.js";
import { sleep } from "../common/sleep.helper.js";

interface GitHubUserData {
  id: number;
  login: string;
  name: string;
  bio: string;
  public_repos: number;
  repos_url: string;
}

interface UserWithRepos {
  user: GitHubUserData;
  repos: GitHubRepo[];
}

export default class GitHubService {
  private users: dataGit[] = [];

  async runGitApi() {
    await this.gitRequest("anthonyguimas");
  }

  async gitRequest(
    username: string = "anthonyguimas"
  ): Promise<dataGit | null> {
    const url = `https://api.github.com/users/${username}`;

    try {
      const response = await fetch(url);

      if (response.status === 404) {
        console.log(`\nUsuário '${username}' não encontrado no GitHub\n`);
        return null;
      }

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const fullData = await response.json();

      if (fullData.message === "Not Found") {
        console.log(`\nUsuário '${username}' não encontrado no GitHub\n`);
        return null;
      }

      const filteredData: dataGit = {
        id: fullData.id,
        login: fullData.login,
        name: fullData.name,
        bio: fullData.bio,
        public_repos: fullData.public_repos,
        repos_url: fullData.repos_url,
      };

      const existingUserIndex = this.users.findIndex(
        (u) => u.id === filteredData.id
      );

      if (existingUserIndex === -1) {
        this.users.push(filteredData);
        console.log(`Usuário '${username}' salvo na lista!`);
      } else {
        this.users[existingUserIndex] = filteredData;
        console.log(`Usuário '${username}' atualizado na lista!`);
      }

      console.log(JSON.stringify(filteredData, null, 2));

      return filteredData;
    } catch (error) {
      console.error("Erro ao buscar dados:", error);
      throw error;
    }
  }

  async getUserRepos(username: string): Promise<GitHubRepo[]> {
    const user = this.users.find(
      (u) => u.login.toLowerCase() === username.toLowerCase()
    );

    if (!user) {
      throw new Error(`Usuário '${username}' não encontrado na lista`);
    }

    try {
      const response = await fetch(user.repos_url);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const fullRepos = await response.json();

      const filteredRepos: GitHubRepo[] = fullRepos.map((repo: any) => ({
        name: repo.name,
        description: repo.description,
        fork: repo.fork,
        stargazers_count: repo.stargazers_count,
      }));

      console.log(
        `\n${filteredRepos.length} repositórios encontrados para '${username}'\n`
      );

      return filteredRepos;
    } catch (error) {
      console.error("Erro ao buscar repositórios:", error);
      throw error;
    }
  }

  async getUserWithRepos(username: string): Promise<UserWithRepos | null> {
    const user = this.users.find(
      (u) => u.login.toLowerCase() === username.toLowerCase()
    );

    if (!user) {
      return null;
    }

    const repos = await this.getUserRepos(username);

    return {
      user,
      repos,
    };
  }

  getAllUsers(): dataGit[] {
    return this.users;
  }

  getTopFiveUsers(): Array<{
    name: string;
    login: string;
    public_repos: number;
  }> {
    return this.users
      .sort((a, b) => b.public_repos - a.public_repos)
      .slice(0, 5)
      .map((user) => ({
        name: user.name,
        login: user.login,
        public_repos: user.public_repos,
      }));
  }
}

const port = process.env.PORT || 3000;
const app = express();

const githubService = new GitHubService();

app.get("/", (req: express.Request, res: express.Response) => {
  res.json({ message: "Servidor rodando" });
});

app.get(
  "/github/:username",
  async (req: express.Request, res: express.Response) => {
    try {
      const username = req.params.username;
      const data = await githubService.gitRequest(username);

      if (data === null) {
        return res.status(404).json({
          error: "Usuário não encontrado no GitHub",
          username: username,
        });
      }

      res.json(data);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar usuário do GitHub" });
    }
  }
);

app.get(
  "/user/:username/details",
  async (req: express.Request, res: express.Response) => {
    try {
      const username = req.params.username;
      const data = await githubService.getUserWithRepos(username);

      if (data === null) {
        return res.status(404).json({
          error: "Usuário não encontrado na lista de salvos",
          message: "Use /github/:username primeiro para salvar o usuário",
        });
      }

      res.json(data);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar informações do usuário" });
    }
  }
);

app.get("/users", (req: express.Request, res: express.Response) => {
  const users = githubService.getAllUsers();
  res.json({
    total: users.length,
    users: users,
  });
});

app.get("/users/top", (req: express.Request, res: express.Response) => {
  const topUsers = githubService.getTopFiveUsers();
  res.json({
    message: "Top 5 usuários com mais repositórios públicos",
    top5: topUsers,
  });
});

app.get("/test-github", async (req: express.Request, res: express.Response) => {
  try {
    const data = await githubService.gitRequest("anthonyguimas");

    if (data === null) {
      return res.status(404).json({
        error: "Usuário não encontrado no GitHub",
      });
    }

    res.json(data);
  } catch (error) {
    res.status(500).json({ error: "Erro ao buscar usuário do GitHub" });
  }
});

app.listen(port, async () => {
  console.log(`Server is running on port ${port}`);
  console.log("\n Rotas disponíveis:");
  console.log("  GET /github/:username          - Busca e salva um usuário");
  console.log(
    "  GET /user/:username/details    - Mostra usuário salvo + repositórios"
  );
  console.log(
    "  GET /users                     - Lista todos os usuários salvos"
  );
  console.log(
    "  GET /users/top                 - Top 5 usuários com mais repos"
  );
  console.log("\n");
});
