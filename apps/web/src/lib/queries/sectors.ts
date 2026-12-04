import type { SectorProfileSchemaDefinition } from '@bluehub/shared';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api-client';

export interface SectorRegistryItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  status: string;
  sortOrder: number;
  profileSchema: SectorProfileSchemaDefinition;
  categories: Array<{
    id: string;
    slug: string;
    name: string;
    description: string | null;
    status: string;
  }>;
}

export function useSectorsQuery() {
  return useQuery<SectorRegistryItem[]>({
    queryKey: ['sectors', 'active'],
    queryFn: () => apiRequest<SectorRegistryItem[]>('/sectors'),
    staleTime: 5 * 60 * 1000,
  });
}

