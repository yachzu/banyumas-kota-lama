import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'

export const usePOI = () =>
  useQuery({ queryKey: ['poi'], queryFn: () => api.poi() })

export const usePOIDetail = (identifier: string) =>
  useQuery({ queryKey: ['poi', identifier], queryFn: () => api.poiDetail(identifier), enabled: !!identifier })

export const useNarasi = (identifier: string, bahasa: string) =>
  useQuery({
    queryKey: ['narasi', identifier, bahasa],
    queryFn: () => api.narasi(identifier, bahasa),
    enabled: !!identifier,
  })

export const useKategori = () =>
  useQuery({ queryKey: ['kategori'], queryFn: () => api.kategori() })

export const useRute = (
  identifiers: string[],
  origin?: { lat: number; lng: number },
) =>
  useQuery({
    queryKey: [
      'rute',
      identifiers.join(','),
      origin ? `${origin.lat},${origin.lng}` : '',
    ],
    queryFn: () => api.rute(identifiers, origin),
    enabled: identifiers.length + (origin ? 1 : 0) >= 2,
  })

export const useWalkMatrix = (origin?: { lat: number; lng: number }) =>
  useQuery({
    queryKey: ['walk-matrix', origin ? `${origin.lat},${origin.lng}` : ''],
    queryFn: () => api.walkMatrix(origin as { lat: number; lng: number }),
    enabled: Boolean(origin),
    staleTime: 5 * 60 * 1000,
  })

export const useLike = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ identifier, liked }: { identifier: string; liked: boolean }) =>
      api.like(identifier, liked),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['poi'] }),
  })
}
