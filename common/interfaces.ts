export interface dataGit {
  id: number;
  login: string;
  name: string;
  bio: string;
  public_repos: number;
  repos_url: string;
}

export interface GitHubRepo {
  name: string;
  description: string;
  fork: boolean;
  stargazers_count: number;
}
