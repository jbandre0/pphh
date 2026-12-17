// Screens that arrive in later phases. Each gets an empty state with some
// personality instead of a blank page.
import { useState } from 'react'
import { Link } from 'react-router'
import { Tour } from './Tour'
import { EmptyState } from '../ui/EmptyState'
import { Icon } from '../ui/Icon'

export function More() {
  const [touring, setTouring] = useState(false)
  return (
    <div>
      <header className="page-header">
        <h1>More</h1>
      </header>
      <div className="card more-list">
        <Link to="/audit">
          <Icon name="pin" />
          Inventory and locations
        </Link>
        <Link to="/wishlist">
          <Icon name="heart" />
          Wishlist
        </Link>
        <button type="button" onClick={() => setTouring(true)}>
          <Icon name="stack" />
          App tour
        </button>
        <Link to="/settings">
          <Icon name="gear" />
          Settings
        </Link>
      </div>
      {touring && (
        <Tour
          onClose={() => setTouring(false)}
          onGo={(hash) => {
            setTouring(false)
            window.location.hash = hash
          }}
        />
      )}
    </div>
  )
}

export function NotFound() {
  return (
    <EmptyState
      icon="disc"
      title="Out of bounds"
      action={
        <Link className="btn btn-primary" to="/">
          Take a drop at home
        </Link>
      }
    >
      This page went OB. Re-tee from the home screen.
    </EmptyState>
  )
}
