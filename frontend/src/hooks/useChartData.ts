import { useState, useEffect } from 'react'
import axios from 'axios'
import type { ChartCandle } from '../types'

export function useChartData(selectedTicker: string) {
  const [chartPeriod, setChartPeriod] = useState('1y')
  const [chartInterval, setChartInterval] = useState('1d')
  const [fetched, setFetched] = useState<{ key: string; data: ChartCandle[] }>({ key: '', data: [] })
  const requestKey = selectedTicker ? `${selectedTicker}|${chartPeriod}|${chartInterval}` : ''

  useEffect(() => {
    if (!selectedTicker || !requestKey) return
    let isCancelled = false

    axios
      .get(
        `/api/chart?ticker=${encodeURIComponent(
          selectedTicker
        )}&period=${chartPeriod}&interval=${chartInterval}`
      )
      .then(res => {
        if (!isCancelled) {
          setFetched({ key: requestKey, data: res.data.status === 'ok' ? res.data.data : [] })
        }
      })
      .catch(() => {
        if (!isCancelled) setFetched({ key: requestKey, data: [] })
      })

    return () => {
      isCancelled = true
    }
  }, [selectedTicker, chartPeriod, chartInterval, requestKey])

  const chartLoading = Boolean(requestKey) && fetched.key !== requestKey
  const chartData = requestKey && fetched.key === requestKey ? fetched.data : []

  return {
    chartPeriod,
    setChartPeriod,
    chartInterval,
    setChartInterval,
    chartData,
    chartLoading,
  }
}
