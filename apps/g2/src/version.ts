// The version shown on the glasses and the phone page: the one packed in app.json, so that a new
// build is told apart at a glance
import app from '../app.json'

export const VERSION: string = app.version
