import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { snapOrigin } from '../utils/distance'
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
) => {
  const snapped = origin ? snapOrigin(origin) : undefined
  return useQuery({
    queryKey: [
      'rute',
      identifiers.join(','),
      snapped ? `${snapped.lat},${snapped.lng}` : '',
    ],
    queryFn: () => api.rute(identifiers, snapped),
    enabled: identifiers.length + (snapped ? 1 : 0) >= 2,
  })
}

export const useWalkMatrix = (origin?: { lat: number; lng: number }) => {
  const snapped = origin ? snapOrigin(origin) : undefined
  return useQuery({
    queryKey: ['walk-matrix', snapped ? `${snapped.lat},${snapped.lng}` : ''],
    queryFn: () => api.walkMatrix(snapped as { lat: number; lng: number }),
    enabled: Boolean(snapped),
  })
}

export const useLike = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ identifier, liked }: { identifier: string; liked: boolean }) =>
      api.like(identifier, liked),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['poi'] }),
  })
}
