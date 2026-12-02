import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'

export const usePOI = (kategoriId?: number) =>
  useQuery({
    queryKey: ['poi', kategoriId],
    queryFn: () => api.poi(kategoriId),
    // ponytail: keepPreviousData mencegah skeleton berkedip saat kategori berganti.
    placeholderData: keepPreviousData,
  })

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

export const useRute = (identifiers: string[]) =>
  useQuery({
    queryKey: ['rute', identifiers.join(',')],
    queryFn: () => api.rute(identifiers),
    enabled: identifiers.length >= 2,
  })

export const useLike = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ identifier, liked }: { identifier: string; liked: boolean }) =>
      api.like(identifier, liked),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['poi'] }),
  })
}
