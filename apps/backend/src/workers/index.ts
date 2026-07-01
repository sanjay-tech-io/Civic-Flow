// Single process running every BullMQ worker for local dev / small deployments. Each
// worker file is independent (own Worker() instance, own queue name) so splitting these
// into separate processes/containers later - for independent scaling - only means changing
// how this file is invoked, not the worker code itself.
import './ai-verification.worker'
import './duplicate.worker'
import './severity.worker'
import './completion.worker'
import './notification.worker'
import './analytics.worker'

console.log('CivicFlow workers started: ai-verification, duplicate, severity, completion-validation, notification, analytics')
