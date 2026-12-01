<script>
  import ArenaViewport from './ArenaViewport.svelte';
  import { createEventDispatcher } from 'svelte';
  const dispatch = createEventDispatcher();
  export let active = true;
</script>
{#if active}<ArenaViewport mode="orbital" on:score={(event) => dispatch('score', event.detail)} />{:else}<div class="sr-only">Orbital arena inactive</div>{/if}
