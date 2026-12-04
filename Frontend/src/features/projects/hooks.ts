import { useQuery } from '@tanstack/react-query';
import { useOutletContext } from 'react-router-dom';
import { api } from '../../lib/api';
import { keys } from '../../lib/queryClient';
import type { ProjectSummary } from '../../types/api';

export const useProjects = () => useQuery({ queryKey: keys.projects, queryFn: api.projects });

export const useProject = (id: string) => useQuery({ queryKey: keys.project(id), queryFn: () => api.project(id) });

export const useMembers = (id: string, enabled = true) =>
  useQuery({ queryKey: keys.members(id), queryFn: () => api.members(id), enabled: enabled && Boolean(id) });

export const useCollaborators = (enabled = true) =>
  useQuery({ queryKey: keys.collaborators, queryFn: api.collaborators, enabled, staleTime: 60_000 });

/** What every project tab receives from <ProjectLayout>. */
export interface ProjectOutlet {
  project: ProjectSummary;
  isPm: boolean;
  /** Element in the page header where a tab can portal its main action button. */
  actionSlot: HTMLElement | null;
}

export const useProjectOutlet = () => useOutletContext<ProjectOutlet>();
