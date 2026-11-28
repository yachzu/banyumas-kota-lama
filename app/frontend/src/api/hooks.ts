import { useQuery } from '@tanstack/react-query'
import { api } from './client'

export const usePOI = (kategoriId?: number) =>
  useQuery({ queryKey: ['poi', kategoriId], queryFn: () => api.poi(kategoriId) })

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
